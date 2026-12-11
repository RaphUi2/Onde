import { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { generateId } from '../lib/validation';
import type { UserPublic, VoicePeer, VoiceSignal } from '../types/onde';

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export interface ActiveVoiceConnection {
  serverId: string;
  serverName: string;
  channelId: string;
  channelName: string;
}

export function useVoiceChannel(currentUser: UserPublic | null) {
  const [connection, setConnection] = useState<ActiveVoiceConnection | null>(null);
  const [peers, setPeers] = useState<VoicePeer[]>([]);
  const [muted, setMuted] = useState(false);
  const [deafened, setDeafened] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);

  const localStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const remoteAudioRefs = useRef<Map<string, HTMLAudioElement>>(new Map());
  const speakingRef = useRef(false);
  const lastSpeakChangeRef = useRef(0);
  const connectionRef = useRef<ActiveVoiceConnection | null>(null);
  connectionRef.current = connection;

  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const deafenedRef = useRef(deafened);
  deafenedRef.current = deafened;

  const cleanupMediaAndPeers = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    peerConnectionsRef.current.forEach((pc) => pc.close());
    peerConnectionsRef.current.clear();
    remoteAudioRefs.current.forEach((audio) => {
      audio.srcObject = null;
      audio.remove();
    });
    remoteAudioRefs.current.clear();
    setMicLevel(0);
    setSpeaking(false);
    speakingRef.current = false;
  }, []);

  const leaveVoice = useCallback(async () => {
    const active = connectionRef.current;
    const uid = currentUser?.uid;
    cleanupMediaAndPeers();
    setConnection(null);
    setPeers([]);
    setMicError(null);

    if (active && uid) {
      const peerPath = `servers/${active.serverId}/channels/${active.channelId}/voicePeers/${uid}`;
      try {
        await deleteDoc(doc(db, 'servers', active.serverId, 'channels', active.channelId, 'voicePeers', uid));
      } catch {
        // Ignore cleanup errors on already-removed peer docs
      }
      void peerPath;
    }
  }, [cleanupMediaAndPeers, currentUser?.uid]);

  const sendSignal = useCallback(
    async (
      serverId: string,
      channelId: string,
      toUid: string,
      type: VoiceSignal['type'],
      payloadObj: unknown
    ) => {
      if (!currentUser) return;
      const sigId = generateId('sig');
      const path = `servers/${serverId}/channels/${channelId}/voiceSignals/${sigId}`;
      try {
        await setDoc(doc(db, 'servers', serverId, 'channels', channelId, 'voiceSignals', sigId), {
          id: sigId,
          fromUid: currentUser.uid,
          toUid,
          type,
          payload: JSON.stringify(payloadObj).slice(0, 7950),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [currentUser]
  );

  const getOrCreatePeerConnection = useCallback(
    (serverId: string, channelId: string, remoteUid: string) => {
      const existing = peerConnectionsRef.current.get(remoteUid);
      if (existing) return existing;

      const pc = new RTCPeerConnection(ICE_SERVERS);

      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current!);
        });
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          void sendSignal(serverId, channelId, remoteUid, 'ice', event.candidate.toJSON());
        }
      };

      pc.ontrack = (event) => {
        const [stream] = event.streams;
        if (!stream) return;
        let audio = remoteAudioRefs.current.get(remoteUid);
        if (!audio) {
          audio = document.createElement('audio');
          audio.autoplay = true;
          audio.style.display = 'none';
          document.body.appendChild(audio);
          remoteAudioRefs.current.set(remoteUid, audio);
        }
        audio.srcObject = stream;
        audio.muted = deafenedRef.current;
      };

      peerConnectionsRef.current.set(remoteUid, pc);
      return pc;
    },
    [sendSignal]
  );

  const joinVoice = useCallback(
    async (target: ActiveVoiceConnection) => {
      if (!currentUser) return;
      if (
        connectionRef.current?.serverId === target.serverId &&
        connectionRef.current?.channelId === target.channelId
      ) {
        return;
      }

      if (connectionRef.current) {
        await leaveVoice();
      }

      setMicError(null);
      let stream: MediaStream | null = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
          video: false,
        });
        localStreamRef.current = stream;
        stream.getAudioTracks().forEach((t) => {
          t.enabled = !mutedRef.current;
        });

        // Web Audio API analyser for real-time voice activity
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const audioCtx = new AudioCtx();
          audioCtxRef.current = audioCtx;
          const source = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          const data = new Uint8Array(analyser.frequencyBinCount);

          const monitorLevel = () => {
            if (!audioCtxRef.current) return;
            analyser.getByteFrequencyData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i += 1) {
              sum += data[i];
            }
            const avg = sum / data.length;
            const normalized = Math.min(100, Math.round((avg / 90) * 100));
            setMicLevel(mutedRef.current ? 0 : normalized);

            const isNowSpeaking = !mutedRef.current && normalized > 14;
            const now = Date.now();
            if (isNowSpeaking !== speakingRef.current && now - lastSpeakChangeRef.current > 450) {
              speakingRef.current = isNowSpeaking;
              lastSpeakChangeRef.current = now;
              setSpeaking(isNowSpeaking);
              const active = connectionRef.current;
              if (active) {
                void updateDoc(
                  doc(db, 'servers', active.serverId, 'channels', active.channelId, 'voicePeers', currentUser.uid),
                  {
                    speaking: isNowSpeaking,
                    updatedAt: serverTimestamp(),
                  }
                ).catch(() => {});
              }
            }
            rafRef.current = requestAnimationFrame(monitorLevel);
          };
          rafRef.current = requestAnimationFrame(monitorLevel);
        }
      } catch {
        setMicError('Microphone inaccessible — connecté en mode écoute.');
      }

      const peerPath = `servers/${target.serverId}/channels/${target.channelId}/voicePeers/${currentUser.uid}`;
      try {
        await setDoc(doc(db, 'servers', target.serverId, 'channels', target.channelId, 'voicePeers', currentUser.uid), {
          uid: currentUser.uid,
          displayName: currentUser.displayName,
          ...(currentUser.avatarUrl ? { avatarUrl: currentUser.avatarUrl } : {}),
          muted: mutedRef.current,
          deafened: deafenedRef.current,
          speaking: false,
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setConnection(target);
      } catch (err) {
        cleanupMediaAndPeers();
        handleFirestoreError(err, OperationType.WRITE, peerPath);
      }
    },
    [cleanupMediaAndPeers, currentUser, leaveVoice]
  );

  const toggleMute = useCallback(async () => {
    const next = !mutedRef.current;
    setMuted(next);
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = !next;
      });
    }
    const active = connectionRef.current;
    if (active && currentUser) {
      try {
        await updateDoc(
          doc(db, 'servers', active.serverId, 'channels', active.channelId, 'voicePeers', currentUser.uid),
          {
            muted: next,
            speaking: false,
            updatedAt: serverTimestamp(),
          }
        );
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `servers/${active.serverId}/channels/${active.channelId}/voicePeers/${currentUser.uid}`
        );
      }
    }
  }, [currentUser]);

  const toggleDeafen = useCallback(async () => {
    const next = !deafenedRef.current;
    setDeafened(next);
    remoteAudioRefs.current.forEach((audio) => {
      audio.muted = next;
    });
    const active = connectionRef.current;
    if (active && currentUser) {
      try {
        await updateDoc(
          doc(db, 'servers', active.serverId, 'channels', active.channelId, 'voicePeers', currentUser.uid),
          {
            deafened: next,
            updatedAt: serverTimestamp(),
          }
        );
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `servers/${active.serverId}/channels/${active.channelId}/voicePeers/${currentUser.uid}`
        );
      }
    }
  }, [currentUser]);

  // Subscribe to voice peers & WebRTC signaling when connected
  useEffect(() => {
    if (!connection || !currentUser) return;
    const { serverId, channelId } = connection;

    const peersPath = `servers/${serverId}/channels/${channelId}/voicePeers`;
    const unsubPeers = onSnapshot(
      collection(db, 'servers', serverId, 'channels', channelId, 'voicePeers'),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as VoicePeer);
        setPeers(list);

        const activeIds = new Set(list.map((p) => p.uid));
        // Close stale peer connections
        peerConnectionsRef.current.forEach((pc, uid) => {
          if (!activeIds.has(uid)) {
            pc.close();
            peerConnectionsRef.current.delete(uid);
            const audio = remoteAudioRefs.current.get(uid);
            if (audio) {
              audio.srcObject = null;
              audio.remove();
              remoteAudioRefs.current.delete(uid);
            }
          }
        });

        // Initiate WebRTC offer deterministically if our UID < peer UID
        list.forEach(async (peer) => {
          if (peer.uid === currentUser.uid) return;
          if (peerConnectionsRef.current.has(peer.uid)) return;
          if (currentUser.uid < peer.uid) {
            const pc = getOrCreatePeerConnection(serverId, channelId, peer.uid);
            try {
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              await sendSignal(serverId, channelId, peer.uid, 'offer', offer);
            } catch {
              // Ignore negotiation race
            }
          }
        });
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, peersPath);
      }
    );

    const signalsPath = `servers/${serverId}/channels/${channelId}/voiceSignals`;
    const signalsQ = query(
      collection(db, 'servers', serverId, 'channels', channelId, 'voiceSignals'),
      where('toUid', '==', currentUser.uid)
    );
    const unsubSignals = onSnapshot(
      signalsQ,
      (snap) => {
        snap.docChanges().forEach(async (change) => {
          if (change.type !== 'added') return;
          const sig = change.doc.data() as VoiceSignal;
          const pc = getOrCreatePeerConnection(serverId, channelId, sig.fromUid);
          try {
            const parsed = JSON.parse(sig.payload);
            if (sig.type === 'offer') {
              await pc.setRemoteDescription(new RTCSessionDescription(parsed));
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              await sendSignal(serverId, channelId, sig.fromUid, 'answer', answer);
            } else if (sig.type === 'answer') {
              if (pc.signalingState === 'have-local-offer') {
                await pc.setRemoteDescription(new RTCSessionDescription(parsed));
              }
            } else if (sig.type === 'ice') {
              await pc.addIceCandidate(new RTCIceCandidate(parsed));
            }
          } catch {
            // Ignore duplicate/stale signaling packet
          } finally {
            void deleteDoc(doc(db, 'servers', serverId, 'channels', channelId, 'voiceSignals', sig.id)).catch(
              () => {}
            );
          }
        });
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, signalsPath);
      }
    );

    return () => {
      unsubPeers();
      unsubSignals();
    };
  }, [connection, currentUser, getOrCreatePeerConnection, sendSignal]);

  // Clean up on unmount / window close
  useEffect(() => {
    const handleUnload = () => {
      void leaveVoice();
    };
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      cleanupMediaAndPeers();
    };
  }, [cleanupMediaAndPeers, leaveVoice]);

  return {
    connection,
    peers,
    muted,
    deafened,
    speaking,
    micLevel,
    micError,
    joinVoice,
    leaveVoice,
    toggleMute,
    toggleDeafen,
  };
}
