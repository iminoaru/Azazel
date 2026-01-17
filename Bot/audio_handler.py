import os
import tempfile
import logging
from openai import OpenAI
from typing import Optional, Dict
import uuid
from datetime import datetime

from dotenv import load_dotenv

logger = logging.getLogger(__name__)

load_dotenv()

api_key = os.getenv("OPENAI_API_KEY")

class AudioHandler:
    def __init__(self, api_key):
        """Initialize AudioHandler with OpenAI API key"""
        if not api_key or not api_key.startswith('sk-'):
            raise ValueError("Invalid OpenAI API key format. Key should start with 'sk-'")

        self.api_key = api_key
        self.client = OpenAI(api_key=self.api_key)
        self.audio_store: Dict[str, list] = {}
        self.audio_metadata: Dict[str, Dict[str, str]] = {}
        self.audio_folder = os.path.join(os.path.dirname(os.path.dirname(__file__)), "uploaded_audio")
        os.makedirs(self.audio_folder, exist_ok=True)

    def transcribe_audio(self, audio_path: str) -> Optional[str]:
        """Transcribe audio using OpenAI Whisper API

        Args:
            audio_path: Path to the audio file

        Returns:
            Transcribed text or None if error
        """
        try:
            if not audio_path or not os.path.exists(audio_path):
                logger.error(f"Audio file not found: {audio_path}")
                return None

            # Use OpenAI API for transcription
            with open(audio_path, "rb") as audio_file:
                logger.info("Converting speech to text using OpenAI Whisper API...")
                transcript = self.client.audio.transcriptions.create(
                    model="whisper-1",
                    file=audio_file
                )

            logger.info("Audio transcription successful")
            return transcript.text

        except Exception as e:
            logger.error(f"Transcription error: {str(e)}")
            return None

        finally:
            # Clean up temp file
            if audio_path and os.path.exists(audio_path):
                try:
                    os.remove(audio_path)
                    logger.debug(f"Removed temporary file: {audio_path}")
                except Exception as e:
                    logger.warning(f"Could not remove temporary file: {e}")

    def transcribe_audio_bytes(self, audio_bytes: bytes, file_extension: str = "wav") -> Optional[str]:
        """Transcribe audio from bytes

        Args:
            audio_bytes: Audio file bytes
            file_extension: File extension (wav, mp3, m4a, etc.)

        Returns:
            Transcribed text or None if error
        """
        try:
            # Save bytes to temporary file
            with tempfile.NamedTemporaryFile(delete=False, suffix=f'.{file_extension}') as tmp_file:
                tmp_file.write(audio_bytes)
                audio_path = tmp_file.name

            # Transcribe
            return self.transcribe_audio(audio_path)

        except Exception as e:
            logger.error(f"Error transcribing audio bytes: {str(e)}")
            return None

    def store_audio(self, audio_bytes: bytes, original_filename: str, session_id: str) -> str:
        """Store audio file and return stored filename"""
        try:
            if session_id not in self.audio_store:
                self.audio_store[session_id] = []
                self.audio_metadata[session_id] = {}

            file_extension = original_filename.split('.')[-1] if '.' in original_filename else 'wav'
            filename = f"{datetime.now().strftime('%Y%m%d%H%M%S')}_{str(uuid.uuid4())[:8]}.{file_extension}"
            permanent_path = os.path.join(self.audio_folder, filename)

            with open(permanent_path, "wb") as f:
                f.write(audio_bytes)

            self.audio_store[session_id].append(permanent_path)
            self.audio_metadata[session_id][permanent_path] = original_filename
            return original_filename
        except Exception as e:
            logger.error(f"Error storing audio: {str(e)}")
            return original_filename

    def remove_audio(self, session_id: str, filename: str) -> bool:
        """Remove an audio file by original filename"""
        try:
            if session_id not in self.audio_store:
                return False

            audio_path_to_remove = None
            if session_id in self.audio_metadata:
                for path, original_name in self.audio_metadata[session_id].items():
                    if original_name == filename:
                        audio_path_to_remove = path
                        break

            if audio_path_to_remove and audio_path_to_remove in self.audio_store[session_id]:
                self.audio_store[session_id].remove(audio_path_to_remove)
                if session_id in self.audio_metadata:
                    del self.audio_metadata[session_id][audio_path_to_remove]

                try:
                    if os.path.exists(audio_path_to_remove):
                        os.unlink(audio_path_to_remove)
                except Exception as e:
                    logger.warning(f"Could not delete audio file {audio_path_to_remove}: {e}")

                return True
            return False
        except Exception as e:
            logger.error(f"Error removing audio: {str(e)}")
            return False
