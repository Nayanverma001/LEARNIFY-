import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Subtitles,
  Maximize2,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Sparkles,
  BookOpen,
  AlertTriangle,
} from "lucide-react";
import { VisualComponentRenderer } from "../visuals";

function splitSentences(text) {
  return String(text || "")
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function pickBrowserVoice(language) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;
  const lang = String(language || "").toLowerCase();
  if (lang.includes("hindi") && !lang.includes("hinglish")) {
    return voices.find((v) => v.lang.startsWith("hi")) || voices.find((v) => v.lang.includes("IN")) || voices[0];
  }
  if (lang.includes("hinglish")) {
    return voices.find((v) => v.lang === "en-IN") || voices.find((v) => v.lang.startsWith("en")) || voices[0];
  }
  return voices.find((v) => v.lang.startsWith("en-US")) || voices.find((v) => v.lang.startsWith("en")) || voices[0];
}

function BoardDiagram({ diagram }) {
  if (!diagram || !diagram.data) return null;
  if (diagram.kind === "table") {
    const cols = Array.isArray(diagram.data.columns) ? diagram.data.columns : [];
    const rows = Array.isArray(diagram.data.rows) ? diagram.data.rows : [];
    return (
      <div style={{ overflowX: "auto", marginTop: 8 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          {cols.length > 0 && (
            <thead>
              <tr>
                {cols.map((c, idx) => (
                  <th
                    key={idx}
                    style={{
                      textAlign: "left",
                      padding: "6px 10px",
                      borderBottom: "1px solid rgba(109, 93, 252, 0.5)",
                      color: "#67e8f9",
                    }}
                  >
                    {String(c)}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {rows.slice(0, 6).map((r, ri) => (
              <tr key={ri}>
                {(Array.isArray(r) ? r : [r]).map((cell, ci) => (
                  <td
                    key={ci}
                    style={{
                      padding: "6px 10px",
                      borderBottom: "1px solid rgba(255,255,255,0.08)",
                      color: "#e2e8f0",
                    }}
                  >
                    {String(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  const nodes = Array.isArray(diagram.data.nodes) ? diagram.data.nodes : [];
  if (!nodes.length) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 8 }}>
      {nodes.slice(0, 7).map((n, idx) => (
        <div key={idx} style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            style={{
              padding: "6px 12px",
              borderRadius: 8,
              background: "rgba(109, 93, 252, 0.22)",
              border: "1px solid rgba(109, 93, 252, 0.5)",
              color: "#f8fafc",
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            {typeof n === "object" ? String(n.label || n.name || n.id || "") : String(n)}
          </span>
          {idx < nodes.length - 1 && <span style={{ color: "#22d3ee", fontWeight: 700 }}>→</span>}
        </div>
      ))}
    </div>
  );
}

export default function LessonPlayer({ script, source = "ai" }) {
  const scenes = script?.scenes || [];
  const [sceneIdx, setSceneIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [speed, setSpeed] = useState(1.1);
  const [sentenceIdx, setSentenceIdx] = useState(0);
  const [selectedTerm, setSelectedTerm] = useState(null);
  const [checkpointAnswer, setCheckpointAnswer] = useState(null);
  const [showCheckpoint, setShowCheckpoint] = useState(false);

  const [voices, setVoices] = useState([]);

  const stageRef = useRef(null);
  const timerRef = useRef(null);
  const speakTimerRef = useRef(null);
  const audioRef = useRef(null);
  const audioUrlRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const syncVoices = () => setVoices(window.speechSynthesis.getVoices() || []);
    syncVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", syncVoices);
    return () => window.speechSynthesis.removeEventListener?.("voiceschanged", syncVoices);
  }, []);

  const scene = scenes[sceneIdx] || null;
  const sentences = useMemo(() => splitSentences(scene?.narration || ""), [scene]);

  useEffect(() => {
    setSentenceIdx(0);
    setSelectedTerm(null);
    setCheckpointAnswer(null);
    setShowCheckpoint(false);
  }, [sceneIdx]);

  useEffect(() => {
    let cancelled = false;
    const stopSpeech = () => {
      cancelled = true;
      if (speakTimerRef.current) clearTimeout(speakTimerRef.current);
      if (timerRef.current) clearTimeout(timerRef.current);
      if (audioRef.current) {
        try {
          audioRef.current.pause();
          audioRef.current.src = "";
        } catch {}
        audioRef.current = null;
      }
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };

    if (!playing || !scene || showCheckpoint) {
      stopSpeech();
      return stopSpeech;
    }

    const currentSentence = sentences[sentenceIdx] || scene.narration || "";
    const wordsCount = Math.max(4, currentSentence.split(/\s+/).length);
    const estMs = Math.max(1800, Math.round((wordsCount / (2.3 * speed)) * 1000));

    let advanced = false;
    const advance = () => {
      if (advanced || cancelled) return;
      advanced = true;
      if (timerRef.current) clearTimeout(timerRef.current);
      if (sentenceIdx + 1 < sentences.length) {
        setSentenceIdx((prev) => prev + 1);
      } else if (scene.checkpoint) {
        setPlaying(false);
        setShowCheckpoint(true);
      } else if (sceneIdx + 1 < scenes.length) {
        setSceneIdx((prev) => prev + 1);
      } else {
        setPlaying(false);
      }
    };

    const speakWithBrowser = () => {
      if (cancelled) return;
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        timerRef.current = setTimeout(advance, estMs);
        return;
      }
      speakTimerRef.current = setTimeout(() => {
        if (cancelled) return;
        try {
          const utter = new SpeechSynthesisUtterance(currentSentence);
          const langLower = String(script?.language || "").toLowerCase();
          utter.lang = langLower.includes("hindi") && !langLower.includes("hinglish") ? "hi-IN" : "en-IN";
          const voice = pickBrowserVoice(script?.language);
          if (voice) utter.voice = voice;
          utter.volume = 1;
          utter.rate = speed;
          utter.onend = advance;
          utter.onerror = () => {
            timerRef.current = setTimeout(advance, estMs);
          };
          window.speechSynthesis.resume?.();
          window.speechSynthesis.speak(utter);
          timerRef.current = setTimeout(advance, estMs + 6000);
        } catch {
          timerRef.current = setTimeout(advance, estMs);
        }
      }, 60);
    };

    const playAudio = async () => {
      if (muted || !currentSentence) {
        timerRef.current = setTimeout(advance, estMs);
        return;
      }

      const apiBase = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
      try {
        const res = await fetch(`${apiBase}/video/tts`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: currentSentence.slice(0, 500),
            language: script?.language || "English",
          }),
          signal: AbortSignal.timeout(4500),
        });
        if (!res.ok) throw new Error("TTS proxy unavailable");
        const blob = await res.blob();
        if (cancelled || !blob.size) return;

        const url = URL.createObjectURL(blob);
        audioUrlRef.current = url;
        const audio = new Audio(url);
        audio.playbackRate = Math.min(2, Math.max(0.75, speed));
        audioRef.current = audio;
        audio.onended = advance;
        audio.onerror = () => speakWithBrowser();
        await audio.play();
        timerRef.current = setTimeout(advance, estMs + 10000);
      } catch {
        speakWithBrowser();
      }
    };

    playAudio();

    return stopSpeech;
  }, [playing, sceneIdx, sentenceIdx, muted, speed, showCheckpoint, scene, sentences, scenes.length, script?.language, voices]);

  useEffect(() => {
    const onKey = (e) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
      if (e.code === "Space") {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.code === "ArrowRight") {
        setSceneIdx((i) => Math.min(scenes.length - 1, i + 1));
      } else if (e.code === "ArrowLeft") {
        setSceneIdx((i) => Math.max(0, i - 1));
      } else if (e.key?.toLowerCase() === "c") {
        setShowCaptions((c) => !c);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [scenes.length]);

  if (!scene) return null;

  const visibleBoardItems = (scene.board || []).filter(
    (item) => (typeof item.revealAt === "number" ? item.revealAt : 0) <= sentenceIdx || !playing && sentenceIdx === 0
  );

  const toggleFullscreen = () => {
    if (!stageRef.current) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      stageRef.current.requestFullscreen?.().catch(() => {});
    }
  };

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {source === "offline" && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 12px",
            borderRadius: 10,
            background: "rgba(245, 158, 11, 0.14)",
            border: "1px solid rgba(245, 158, 11, 0.4)",
            color: "#fbbf24",
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          <AlertTriangle size={16} />
          <span>
            Basic mode: AI unavailable — compiled directly from your uploaded material.
            {script?.aiError ? ` (${String(script.aiError).slice(0, 120)})` : ""}
          </span>
        </div>
      )}

      {/* 16:9 Whiteboard Stage */}
      <div
        ref={stageRef}
        style={{
          position: "relative",
          borderRadius: 18,
          overflow: "hidden",
          background: "radial-gradient(circle at 15% 15%, #1d1b42 0%, #0d1224 55%, #080b16 100%)",
          border: "1px solid rgba(109, 93, 252, 0.35)",
          boxShadow: "0 20px 50px rgba(8, 11, 22, 0.4)",
          color: "#f8fafc",
          minHeight: 360,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "20px 24px",
        }}
      >
        {/* Top Chapter Bar */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span
              style={{
                padding: "4px 10px",
                borderRadius: 999,
                background: "rgba(109, 93, 252, 0.25)",
                border: "1px solid rgba(109, 93, 252, 0.5)",
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: "0.06em",
                textTransform: "uppercase",
                color: "#c4b5fd",
              }}
            >
              Scene {sceneIdx + 1}/{scenes.length} · {scene.chapter}
            </span>
            <span style={{ fontSize: 12, color: "#94a3b8" }}>{script.title}</span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "4px 10px",
              borderRadius: 999,
              background: playing ? "rgba(16, 185, 129, 0.16)" : "rgba(255,255,255,0.06)",
              border: `1px solid ${playing ? "rgba(16, 185, 129, 0.45)" : "rgba(255,255,255,0.12)"}`,
              fontSize: 12,
              color: playing ? "#34d399" : "#cbd5e1",
            }}
          >
            <Sparkles size={13} />
            <span>{playing ? "AI Tutor Speaking" : "Paused"}</span>
          </div>
        </div>

        {/* Whiteboard Items */}
        <div style={{ margin: "18px 0", display: "grid", gap: 12, flex: 1, alignContent: "start" }}>
          <AnimatePresence mode="popLayout">
            {visibleBoardItems.map((item, idx) => (
              <motion.div
                key={`${scene.id}-b-${idx}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
                style={{
                  padding: item.type === "heading" ? "4px 0" : "12px 16px",
                  borderRadius: 12,
                  background:
                    item.type === "heading"
                      ? "transparent"
                      : item.type === "highlight"
                      ? "rgba(6, 182, 212, 0.12)"
                      : "rgba(255, 255, 255, 0.04)",
                  border:
                    item.type === "heading"
                      ? "none"
                      : item.type === "highlight"
                      ? "1px solid rgba(34, 211, 238, 0.4)"
                      : "1px solid rgba(255, 255, 255, 0.09)",
                }}
              >
                {item.type === "heading" ? (
                  <h3
                    style={{
                      margin: 0,
                      fontFamily: "var(--font-board)",
                      fontSize: 26,
                      fontWeight: 700,
                      color: "#ffffff",
                      letterSpacing: "normal",
                    }}
                  >
                    {item.text}
                  </h3>
                ) : (
                  <div>
                    <div
                      style={{
                        fontFamily: item.type === "example" ? "var(--font-board)" : "var(--font-ui)",
                        fontSize: item.type === "example" ? 18 : 15,
                        color: "#f1f5f9",
                        lineHeight: 1.5,
                      }}
                    >
                      {item.text}
                    </div>
                    {item.latex && (
                      <div
                        style={{
                          marginTop: 6,
                          padding: "6px 10px",
                          borderRadius: 8,
                          background: "rgba(15, 23, 42, 0.7)",
                          fontFamily: "monospace",
                          color: "#67e8f9",
                          fontSize: 14,
                        }}
                      >
                        {item.latex}
                      </div>
                    )}
                    {item.diagram && <BoardDiagram diagram={item.diagram} />}
                    {item.component && (
                      <div style={{ marginTop: 10 }}>
                        <VisualComponentRenderer component={item.component} props={item.props || {}} fallbackText={item.text} />
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            ))}
          </AnimatePresence>

          {/* Tap-to-define Key Terms */}
          {(scene.keyTerms || []).length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 4 }}>
              {scene.keyTerms.map((kt, idx) => {
                const term = typeof kt === "string" ? kt : kt.term;
                const def = typeof kt === "string" ? "Key concept from this scene." : kt.definition;
                const active = selectedTerm?.term === term;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedTerm(active ? null : { term, def })}
                    style={{
                      padding: "4px 10px",
                      borderRadius: 999,
                      border: "1px solid rgba(167, 139, 250, 0.45)",
                      background: active ? "rgba(109, 93, 252, 0.4)" : "rgba(109, 93, 252, 0.14)",
                      color: "#e9d5ff",
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {term}
                  </button>
                );
              })}
            </div>
          )}

          {selectedTerm && (
            <div
              style={{
                padding: "10px 14px",
                borderRadius: 10,
                background: "rgba(15, 23, 42, 0.9)",
                border: "1px solid rgba(34, 211, 238, 0.45)",
                fontSize: 13,
                color: "#e2e8f0",
              }}
            >
              <strong style={{ color: "#67e8f9" }}>{selectedTerm.term}:</strong> {selectedTerm.def}
            </div>
          )}
        </div>

        {/* Live Synced Captions */}
        {showCaptions && (
          <div
            style={{
              padding: "10px 14px",
              borderRadius: 10,
              background: "rgba(5, 8, 18, 0.85)",
              border: "1px solid rgba(34, 211, 238, 0.35)",
              fontSize: 14,
              fontWeight: 600,
              color: "#ffffff",
              textAlign: "center",
            }}
          >
            {sentences[sentenceIdx] || scene.narration}
          </div>
        )}

        {/* Checkpoint Quiz Overlay */}
        {showCheckpoint && scene.checkpoint && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: "rgba(8, 11, 22, 0.94)",
              padding: 24,
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              gap: 14,
              zIndex: 10,
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 800, color: "#34d399", textTransform: "uppercase" }}>
              Scene Checkpoint
            </div>
            <div style={{ fontSize: 18, fontWeight: 700, color: "#ffffff" }}>
              {scene.checkpoint.question}
            </div>
            <div style={{ display: "grid", gap: 8 }}>
              {(scene.checkpoint.options || []).map((opt, oi) => {
                const chosen = checkpointAnswer === oi;
                const correct = oi === scene.checkpoint.answerIndex;
                return (
                  <button
                    key={oi}
                    type="button"
                    onClick={() => setCheckpointAnswer(oi)}
                    style={{
                      textAlign: "left",
                      padding: "10px 14px",
                      borderRadius: 10,
                      border: chosen
                        ? `1px solid ${correct ? "#10b981" : "#ef4444"}`
                        : "1px solid rgba(255,255,255,0.15)",
                      background: chosen
                        ? correct
                          ? "rgba(16, 185, 129, 0.2)"
                          : "rgba(239, 68, 68, 0.2)"
                        : "rgba(255,255,255,0.05)",
                      color: "#f8fafc",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    {chosen && (correct ? <CheckCircle2 size={16} color="#10b981" /> : <XCircle size={16} color="#ef4444" />)}
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
            {checkpointAnswer !== null && (
              <div style={{ fontSize: 13, color: "#cbd5e1" }}>{scene.checkpoint.explain}</div>
            )}
            <div style={{ display: "flex", gap: 10, marginTop: 4 }}>
              <button
                type="button"
                onClick={() => {
                  setShowCheckpoint(false);
                  setCheckpointAnswer(null);
                  setSentenceIdx(0);
                  setPlaying(true);
                }}
                style={{
                  padding: "8px 14px",
                  borderRadius: 8,
                  border: "1px solid rgba(255,255,255,0.2)",
                  background: "transparent",
                  color: "#f8fafc",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <RotateCcw size={14} /> Replay Scene
              </button>
              {sceneIdx + 1 < scenes.length && (
                <button
                  type="button"
                  onClick={() => {
                    setShowCheckpoint(false);
                    setSceneIdx((i) => i + 1);
                    setPlaying(true);
                  }}
                  style={{
                    padding: "8px 16px",
                    borderRadius: 8,
                    border: "none",
                    background: "var(--primary, #6d5dfc)",
                    color: "#ffffff",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Next Scene →
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Player Controls */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          padding: "10px 14px",
          borderRadius: 12,
          background: "var(--surface, #ffffff)",
          border: "1px solid var(--border, #e4e7f0)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button
            type="button"
            onClick={() => setSceneIdx((i) => Math.max(0, i - 1))}
            disabled={sceneIdx === 0}
            aria-label="Previous scene"
            style={{ padding: 8, borderRadius: 8, border: "1px solid var(--border, #e4e7f0)", background: "transparent", cursor: "pointer" }}
          >
            <SkipBack size={16} />
          </button>
          <button
            type="button"
            onClick={() => {
              if (!playing && typeof window !== "undefined" && "speechSynthesis" in window) {
                window.speechSynthesis.resume?.();
              }
              setPlaying((p) => !p);
            }}
            style={{
              padding: "8px 16px",
              borderRadius: 8,
              border: "none",
              background: "var(--primary, #6d5dfc)",
              color: "#ffffff",
              fontWeight: 700,
              display: "flex",
              alignItems: "center",
              gap: 6,
              cursor: "pointer",
            }}
          >
            {playing ? <Pause size={16} /> : <Play size={16} />}
            <span>{playing ? "Pause" : "Play Lesson"}</span>
          </button>
          <button
            type="button"
            onClick={() => setSceneIdx((i) => Math.min(scenes.length - 1, i + 1))}
            disabled={sceneIdx >= scenes.length - 1}
            aria-label="Next scene"
            style={{ padding: 8, borderRadius: 8, border: "1px solid var(--border, #e4e7f0)", background: "transparent", cursor: "pointer" }}
          >
            <SkipForward size={16} />
          </button>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <select
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            aria-label="Playback speed"
            style={{ padding: "6px 8px", borderRadius: 8, border: "1px solid var(--border, #e4e7f0)", fontSize: 13 }}
          >
            <option value={0.85}>0.85x</option>
            <option value={1.0}>1.0x</option>
            <option value={1.1}>1.1x</option>
            <option value={1.35}>1.35x</option>
            <option value={1.6}>1.6x</option>
          </select>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label="Toggle voice"
            style={{ padding: 8, borderRadius: 8, border: "1px solid var(--border, #e4e7f0)", background: "transparent", cursor: "pointer" }}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <button
            type="button"
            onClick={() => setShowCaptions((c) => !c)}
            aria-label="Toggle captions"
            style={{
              padding: 8,
              borderRadius: 8,
              border: "1px solid var(--border, #e4e7f0)",
              background: showCaptions ? "var(--primary-soft, rgba(109,93,252,0.12))" : "transparent",
              cursor: "pointer",
            }}
          >
            <Subtitles size={16} />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="Fullscreen"
            style={{ padding: 8, borderRadius: 8, border: "1px solid var(--border, #e4e7f0)", background: "transparent", cursor: "pointer" }}
          >
            <Maximize2 size={16} />
          </button>
        </div>
      </div>

      {/* Chapter Pills */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {scenes.map((s, idx) => (
          <button
            key={s.id || idx}
            type="button"
            onClick={() => {
              setSceneIdx(idx);
              setPlaying(true);
            }}
            style={{
              padding: "6px 12px",
              borderRadius: 999,
              border: idx === sceneIdx ? "1px solid var(--primary, #6d5dfc)" : "1px solid var(--border, #e4e7f0)",
              background: idx === sceneIdx ? "var(--primary-soft, rgba(109,93,252,0.12))" : "var(--surface, #fff)",
              color: idx === sceneIdx ? "var(--primary, #6d5dfc)" : "var(--ink, #17142d)",
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {idx + 1}. {s.chapter}
          </button>
        ))}
      </div>

      {/* Visual Notes Summary */}
      <div
        style={{
          padding: 16,
          borderRadius: 14,
          background: "var(--surface, #ffffff)",
          border: "1px solid var(--border, #e4e7f0)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, fontSize: 14, marginBottom: 8 }}>
          <BookOpen size={16} color="var(--primary, #6d5dfc)" />
          <span>Scene Script & Visual Notes</span>
        </div>
        <p style={{ margin: 0, fontSize: 14, color: "var(--muted, #646881)", lineHeight: 1.6 }}>
          {scene.narration}
        </p>
      </div>
    </div>
  );
}
