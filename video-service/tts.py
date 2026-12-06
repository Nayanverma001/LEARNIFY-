import asyncio, wave, os, re
from pathlib import Path


def _write_silent_wav(text, output_path):
    duration=max(1.5,min(120.0,len(text or '')/13.0)); rate=22050
    with wave.open(str(output_path),'wb') as a:
        a.setnchannels(1); a.setsampwidth(2); a.setframerate(rate); a.writeframes(b'\x00\x00'*int(duration*rate))


def _pyttsx3(text, output, voice_hint=None, rate=165):
    import pyttsx3
    engine=pyttsx3.init(); engine.setProperty('rate',rate)
    if voice_hint and voice_hint!='default':
        for voice in engine.getProperty('voices'):
            if voice_hint.lower() in f'{voice.id} {voice.name}'.lower(): engine.setProperty('voice',voice.id); break
    engine.save_to_file(text,str(output)); engine.runAndWait(); engine.stop()
    if not output.exists() or output.stat().st_size<1000: raise RuntimeError('TTS produced no usable audio')


PERSONA_VOICE_MAP = {
    "desi_male": "en-IN-PrabhatNeural",
    "desi_female": "en-IN-NeerjaNeural",
    "tech_brian": "en-US-AndrewMultilingualNeural",
    "documentary": "en-US-AndrewNeural",
    "storyteller_female": "en-US-AvaMultilingualNeural",
    "british_ryan": "en-GB-RyanNeural",
}


def _clean_text_for_speech(text: str) -> str:
    """Convert markdown, LaTeX, and symbols into natural spoken phrasing."""
    s = str(text or "").strip()
    if not s:
        return ""
    # Strip markdown formatting
    s = re.sub(r"\*\*(.+?)\*\*", r"\1", s)
    s = re.sub(r"__(.+?)__", r"\1", s)
    s = re.sub(r"`([^`]+)`", r"\1", s)
    # Basic LaTeX to spoken form
    s = re.sub(r"\\frac\{([^}]+)\}\{([^}]+)\}", r"\1 divided by \2", s)
    s = re.sub(r"\\sqrt\{([^}]+)\}", r"square root of \1", s)
    for latex, spoken in [
        (r"\\alpha", "alpha"),
        (r"\\beta", "beta"),
        (r"\\gamma", "gamma"),
        (r"\\theta", "theta"),
        (r"\\sigma", "sigma"),
        (r"\\lambda", "lambda"),
        (r"\\sum", "sum of"),
        (r"\\times", "times"),
        (r"\\cdot", "times"),
        (r"\\approx", "approximately"),
        (r"\\le", "less than or equal to"),
        (r"\\ge", "greater than or equal to"),
        (r"\\neq", "not equal to"),
    ]:
        s = re.sub(latex, f" {spoken} ", s)
    s = s.replace("$", "")
    s = s.replace("->", " leads to ").replace("=>", " implies ")
    s = s.replace("...", ", ")
    s = re.sub(r"\s+", " ", s).strip()
    return s


def _edge_tts(text, output, voice, rate_str="+0%"):
    # pyrefly: ignore [missing-import]
    import edge_tts
    asyncio.run(edge_tts.Communicate(text, voice, rate=rate_str).save(str(output)))


def _generate(text, output_path, voice_hint="default", pace="1.0", language="English"):
    output = Path(output_path)

    text_for_tts = _clean_text_for_speech(text)
    if not text_for_tts:
        _write_silent_wav("", output)
        return

    # Calculate Edge-TTS rate percentage string from pace
    try:
        pace_float = float(pace)
        diff = int(round((pace_float - 1.0) * 100))
        rate_str = f"+{diff}%" if diff >= 0 else f"{diff}%"
    except Exception:
        rate_str = "+0%"

    lang_lower = (language or "").lower()
    is_pure_hindi = "hindi" in lang_lower and "hinglish" not in lang_lower
    is_hinglish = "hinglish" in lang_lower

    # Determine voice based on selected persona or language
    if voice_hint in PERSONA_VOICE_MAP:
        selected_voice = PERSONA_VOICE_MAP[voice_hint]
    else:
        selected_voice = os.environ.get('TTS_VOICE')
        if not selected_voice:
            if is_pure_hindi:
                selected_voice = "hi-IN-SwaraNeural" if voice_hint == "female" else "hi-IN-MadhurNeural"
            elif is_hinglish:
                selected_voice = "en-IN-NeerjaNeural" if voice_hint == "female" else "en-IN-PrabhatNeural"
            else:
                selected_voice = (
                    "en-US-AvaMultilingualNeural"
                    if voice_hint == "female"
                    else "en-US-AndrewMultilingualNeural"
                )

    # Primary TTS via Edge-TTS (high quality neural)
    try:
        _edge_tts(text_for_tts, output, selected_voice, rate_str=rate_str)
        return
    except Exception as e:
        print(f"Edge-TTS failed with voice {selected_voice}: {e}")

    # Kokoro fallback for non-Hindi if available
    if not is_pure_hindi:
        try:
            from tts_worker import generate_with_kokoro
            k_voice = "af_heart" if voice_hint == "female" else "am_fenrir"
            if generate_with_kokoro(text_for_tts, str(output), voice=k_voice):
                return
        except Exception as e:
            print(f"Kokoro TTS fallback failed: {e}")

    # Ultimate offline system voice fallback
    try:
        _pyttsx3(text_for_tts, output, voice_hint, rate=int(165 * float(pace or 1.0)))
        return
    except Exception:
        _write_silent_wav(text_for_tts, output)


async def generate_audio(text, output_path, voice='default', language='English', pace='1.0'):
    await asyncio.to_thread(_generate, text, output_path, voice, pace, language)
