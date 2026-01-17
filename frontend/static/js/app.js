/**
 * Main Application Logic for Azazel AI
 */

class AzazelApp {
    constructor() {
        this.apiClient = new AzazelAPIClient();
        this.messages = [];
        this.sessionId = this.generateSessionId();
        this.uploadedFiles = [];
        this.activeStreamController = null;

        // Initialize
        this.initializeElements();
        this.loadSettings();
        this.attachEventListeners();
        this.checkAPIHealth();

        // Configure marked.js for markdown
        marked.setOptions({
            highlight: function(code, lang) {
                if (lang && hljs.getLanguage(lang)) {
                    return hljs.highlight(code, { language: lang }).value;
                }
                return hljs.highlightAuto(code).value;
            },
            breaks: true,
            gfm: true,
        });
    }

    initializeElements() {
        // Input elements
        this.apiKeyInput = document.getElementById('api-key-input');
        this.apiKeyToggle = document.getElementById('api-key-toggle');
        this.apiKeyModal = document.getElementById('api-key-modal');
        this.apiKeyOpenBtn = document.getElementById('api-key-open-btn');
        this.apiKeySaveBtn = document.getElementById('api-key-save-btn');
        this.apiKeyCancelBtn = document.getElementById('api-key-cancel-btn');
        this.apiKeyStatus = document.getElementById('api-key-status');
        this.modelSelect = document.getElementById('model-select');
        this.temperatureSlider = document.getElementById('temperature-slider');
        this.tempValue = document.getElementById('temp-value');
        this.messageInput = document.getElementById('message-input');
        this.personalitySelect = document.getElementById('personality-select');
        this.languageSelect = document.getElementById('language-select');

        // Buttons
        this.sendBtn = document.getElementById('send-btn');
        this.newChatBtn = document.getElementById('new-chat-btn');
        this.clearChatBtn = document.getElementById('clear-chat-btn');
        this.imageUploadBtn = document.getElementById('image-upload-btn');
        this.audioUploadBtn = document.getElementById('audio-upload-btn');
        this.removeAttachmentBtn = document.getElementById('remove-attachment-btn');

        // File inputs
        this.imageFileInput = document.getElementById('image-file-input');
        this.audioFileInput = document.getElementById('audio-file-input');

        // Toggles
        this.webSearchToggle = document.getElementById('web-search-toggle');
        this.codeExecutionToggle = document.getElementById('code-execution-toggle');
        this.documentModeToggle = document.getElementById('document-mode-toggle');

        // Containers
        this.messagesContainer = document.getElementById('messages-container');
        this.statusText = document.getElementById('status-text');
        this.sidebar = document.getElementById('sidebar');
        this.documentUploadSection = document.getElementById('document-upload-section');
        this.fileUpload = document.getElementById('file-upload');
        this.uploadedFilesDiv = document.getElementById('uploaded-files');
        this.attachmentPreview = document.getElementById('attachment-preview');
        this.attachmentName = document.getElementById('attachment-name');
        this.attachmentIcon = document.getElementById('attachment-icon');

        // State for current attachment
        this.currentAttachment = null;
    }

    attachEventListeners() {
        // Send message
        this.sendBtn.addEventListener('click', () => this.sendMessage());
        this.messageInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });

        // Auto-resize textarea
        this.messageInput.addEventListener('input', () => {
            this.messageInput.style.height = 'auto';
            this.messageInput.style.height = this.messageInput.scrollHeight + 'px';
        });

        // Settings
        this.apiKeyInput.addEventListener('change', () => this.saveSettings());
        if (this.apiKeyToggle) {
            this.apiKeyToggle.addEventListener('click', () => this.toggleApiKeyVisibility());
        }
        if (this.apiKeyOpenBtn) {
            this.apiKeyOpenBtn.addEventListener('click', () => this.openApiKeyModal());
        }
        if (this.apiKeySaveBtn) {
            this.apiKeySaveBtn.addEventListener('click', () => {
                if (!this.apiKeyInput.value.trim()) {
                    this.setStatus('error', 'API key required');
                    return;
                }
                this.saveSettings();
                this.closeApiKeyModal();
            });
        }
        if (this.apiKeyCancelBtn) {
            this.apiKeyCancelBtn.addEventListener('click', () => this.closeApiKeyModal());
        }
        if (this.apiKeyModal) {
            this.apiKeyModal.addEventListener('click', (event) => {
                if (event.target === this.apiKeyModal) {
                    this.closeApiKeyModal();
                }
            });
        }
        this.modelSelect.addEventListener('change', () => this.saveSettings());
        this.temperatureSlider.addEventListener('input', (e) => {
            this.tempValue.textContent = e.target.value;
            this.saveSettings();
        });
        this.personalitySelect.addEventListener('change', () => this.saveSettings());
        this.languageSelect.addEventListener('change', () => this.saveSettings());

        // Buttons
        if (this.newChatBtn) {
            this.newChatBtn.addEventListener('click', () => this.newChat());
        }
        if (this.clearChatBtn) {
            this.clearChatBtn.addEventListener('click', () => this.clearChat());
        }

        // Audio/Image upload buttons
        if (this.imageUploadBtn && this.imageFileInput) {
            this.imageUploadBtn.addEventListener('click', () => {
                this.imageFileInput.click();
            });
        }
        if (this.audioUploadBtn && this.audioFileInput) {
            this.audioUploadBtn.addEventListener('click', () => {
                this.audioFileInput.click();
            });
        }
        if (this.removeAttachmentBtn) {
            this.removeAttachmentBtn.addEventListener('click', () => this.removeAttachment());
        }

        // File inputs
        if (this.imageFileInput) {
            this.imageFileInput.addEventListener('change', (e) => this.handleImageUpload(e));
        }
        if (this.audioFileInput) {
            this.audioFileInput.addEventListener('change', (e) => this.handleAudioUpload(e));
        }

        // Document upload is always visible
        // Document mode checkbox now only forces RAG mode when checked

        // File upload
        this.fileUpload.addEventListener('change', (e) => this.handleFileUpload(e));
    }

    loadSettings() {
        const apiKey = localStorage.getItem(CONFIG.STORAGE_KEYS.API_KEY);
        const model = localStorage.getItem(CONFIG.STORAGE_KEYS.MODEL);
        const temperature = localStorage.getItem(CONFIG.STORAGE_KEYS.TEMPERATURE);

        if (apiKey) this.apiKeyInput.value = apiKey;
        if (model) this.modelSelect.value = model;
        if (temperature) {
            this.temperatureSlider.value = temperature;
            this.tempValue.textContent = temperature;
        }

        this.updateApiKeyStatus();

        // Load messages
        const savedMessages = localStorage.getItem(CONFIG.STORAGE_KEYS.MESSAGES);
        if (savedMessages) {
            this.messages = JSON.parse(savedMessages);
            this.renderMessages();
        }

        if (!apiKey) {
            this.openApiKeyModal();
        }
    }

    saveSettings() {
        localStorage.setItem(CONFIG.STORAGE_KEYS.API_KEY, this.apiKeyInput.value);
        localStorage.setItem(CONFIG.STORAGE_KEYS.MODEL, this.modelSelect.value);
        localStorage.setItem(CONFIG.STORAGE_KEYS.TEMPERATURE, this.temperatureSlider.value);
        this.updateApiKeyStatus();
    }

    updateApiKeyStatus() {
        if (!this.apiKeyStatus) return;
        const apiKey = this.apiKeyInput.value.trim();
        if (apiKey) {
            const tail = apiKey.slice(-4);
            this.apiKeyStatus.textContent = `API key connected (**** ${tail})`;
        } else {
            this.apiKeyStatus.textContent = 'API key not set';
        }
    }

    openApiKeyModal() {
        if (!this.apiKeyModal) return;
        this.apiKeyModal.classList.remove('hidden');
        this.apiKeyInput.focus();
    }

    closeApiKeyModal() {
        if (!this.apiKeyModal) return;
        this.apiKeyModal.classList.add('hidden');
    }

    getApiKey() {
        const apiKey = this.apiKeyInput.value.trim();
        if (!apiKey) {
            this.setStatus('error', 'API key required');
            this.openApiKeyModal();
            return null;
        }
        return apiKey;
    }

    toggleApiKeyVisibility() {
        const isHidden = this.apiKeyInput.type === 'password';
        this.apiKeyInput.type = isHidden ? 'text' : 'password';
        this.apiKeyToggle.setAttribute('aria-pressed', String(isHidden));
    }

    saveMessages() {
        localStorage.setItem(CONFIG.STORAGE_KEYS.MESSAGES, JSON.stringify(this.messages));
    }

    generateSessionId() {
        return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    }

    setStatus(state, text) {
        this.statusText.textContent = text;
        this.statusText.classList.remove('status--ok', 'status--busy', 'status--error');
        if (state) {
            this.statusText.classList.add(`status--${state}`);
        }
    }

    abortActiveStream() {
        if (this.activeStreamController) {
            this.activeStreamController.abort();
            this.activeStreamController = null;
        }
    }

    async checkAPIHealth() {
        const healthy = await this.apiClient.healthCheck();
        if (healthy) {
            this.setStatus('ok', 'Ready to chat');
        } else {
            this.setStatus('error', 'API offline');
        }
    }

    toggleSidebar() {
        this.sidebar.classList.toggle('open');
    }

    async sendMessage() {
        const message = this.messageInput.value.trim();
        if (!message) return;

        const apiKey = this.getApiKey();
        if (!apiKey) {
            return;
        }

        this.abortActiveStream();
        const streamController = new AbortController();
        this.activeStreamController = streamController;

        // Clear input
        this.messageInput.value = '';
        this.messageInput.style.height = 'auto';

        // Add user message
        this.addMessage('user', message);

        // Disable send button
        this.sendBtn.disabled = true;
        this.setStatus('busy', 'Thinking...');
        let hadError = false;
        let messageElement = null;
        let receivedChunk = false;

        try {
            // Always use smart backend routing via streaming endpoint
            const chatHistory = this.messages.map(m => ({
                role: m.role,
                message: m.content
            }));

            let assistantMessage = '';
            messageElement = this.addMessage('assistant', '');
            this.setMessageTyping(messageElement, true);

            // Get checkbox states - these tell backend to FORCE certain modes
            const forceWebSearch = this.webSearchToggle.checked;
            const forceDocumentMode = this.documentModeToggle.checked;

            // Backend will auto-detect: RAG → Programming → Web Search → Basic Chat
            for await (const chunk of this.apiClient.streamMessage(message, this.sessionId, apiKey, chatHistory, {
                language: this.getLanguage(),
                personality: this.getPersonalityPrompt(),
                forceWebSearch: forceWebSearch,
                forceDocumentMode: forceDocumentMode,
                signal: streamController.signal
            })) {
                if (!receivedChunk) {
                    this.setMessageTyping(messageElement, false);
                    receivedChunk = true;
                }
                assistantMessage += chunk;
                this.updateMessage(messageElement, assistantMessage);
            }
            this.setMessageTyping(messageElement, false);

        } catch (error) {
            if (error.name === 'AbortError') {
                if (messageElement && !receivedChunk) {
                    messageElement.remove();
                    if (this.messages.length && this.messages[this.messages.length - 1].role === 'assistant') {
                        this.messages.pop();
                    }
                }
                this.setStatus('ok', 'Ready to chat');
            } else {
                console.error('Error:', error);
                this.addMessage('assistant', `Error: ${error.message}`);
                hadError = true;
                this.setStatus('error', 'Request failed');
            }
        } finally {
            if (this.activeStreamController === streamController) {
                this.activeStreamController = null;
            }
        }

        if (!hadError) {
            this.setStatus('ok', 'Ready to chat');
        }
        this.sendBtn.disabled = false;
        this.saveMessages();
        this.scrollToBottom();
    }

    addMessage(role, content) {
        const message = { role, content, timestamp: new Date().toISOString() };
        this.messages.push(message);

        const emptyState = this.messagesContainer.querySelector('.empty-state');
        if (emptyState) {
            emptyState.remove();
        }

        const messageDiv = document.createElement('div');
        messageDiv.className = `message message--${role}`;

        const contentDiv = document.createElement('div');
        contentDiv.className = 'message__bubble';

        const messageContent = document.createElement('div');
        messageContent.className = 'message-content';
        messageContent.innerHTML = marked.parse(content);

        // Highlight code blocks
        messageContent.querySelectorAll('pre code').forEach((block) => {
            hljs.highlightElement(block);
        });

        contentDiv.appendChild(messageContent);
        messageDiv.appendChild(contentDiv);

        this.messagesContainer.appendChild(messageDiv);
        this.scrollToBottom();

        return messageDiv;
    }

    setMessageTyping(messageElement, isTyping) {
        if (!messageElement) return;
        const messageContent = messageElement.querySelector('.message-content');
        if (!messageContent) return;

        if (isTyping) {
            messageElement.classList.add('message--typing');
            messageContent.innerHTML = '<div class="typing-indicator"><span></span><span></span><span></span></div>';
            return;
        }

        messageElement.classList.remove('message--typing');
    }

    updateMessage(messageElement, content) {
        const messageContent = messageElement.querySelector('.message-content');
        messageContent.innerHTML = marked.parse(content);

        // Highlight code blocks
        messageContent.querySelectorAll('pre code').forEach((block) => {
            hljs.highlightElement(block);
        });

        this.scrollToBottom();
    }

    addTypingIndicator() {
        const id = 'typing-' + Date.now();
        const messageDiv = document.createElement('div');
        messageDiv.id = id;
        messageDiv.className = 'message message--assistant message--typing';

        const contentDiv = document.createElement('div');
        contentDiv.className = 'message__bubble';

        const typingDiv = document.createElement('div');
        typingDiv.className = 'typing-indicator';
        typingDiv.innerHTML = '<span></span><span></span><span></span>';

        contentDiv.appendChild(typingDiv);
        messageDiv.appendChild(contentDiv);
        this.messagesContainer.appendChild(messageDiv);

        this.scrollToBottom();
        return id;
    }

    removeTypingIndicator(id) {
        const element = document.getElementById(id);
        if (element) {
            element.remove();
        }
    }

    renderMessages() {
        this.messagesContainer.innerHTML = '';
        if (this.messages.length === 0) {
            this.messagesContainer.innerHTML = `
                <div class="empty-state">
                    <h3>Start a conversation</h3>
                    <p>Bring your documents, images, or questions. Azazel will respond with context-aware guidance.</p>
                </div>
            `;
            return;
        }

        this.messages.forEach(msg => {
            this.addMessage(msg.role, msg.content);
        });
    }

    newChat() {
        this.clearChat();
        this.sessionId = this.generateSessionId();
    }

    clearChat() {
        this.messages = [];
        this.messagesContainer.innerHTML = `
            <div class="empty-state">
                <h3>Start a conversation</h3>
                <p>Bring your documents, images, or questions. Azazel will respond with context-aware guidance.</p>
            </div>
        `;
        this.saveMessages();
    }

    async handleFileUpload(event) {
        this.abortActiveStream();
        const files = Array.from(event.target.files);
        const apiKey = this.getApiKey();
        if (!apiKey) {
            return;
        }

        for (const file of files) {
            try {
                this.setStatus('busy', `Uploading ${file.name}...`);
                const response = await this.apiClient.uploadDocument(file, this.sessionId, apiKey);

                if (response.success) {
                    this.uploadedFiles.push(file);
                    this.renderUploadedFiles();
                }
            } catch (error) {
                console.error('Upload error:', error);
                alert(`Failed to upload ${file.name}: ${error.message}`);
                this.setStatus('error', `Upload failed: ${file.name}`);
            }
        }

        this.setStatus('ok', 'Ready to chat');
        event.target.value = ''; // Reset file input
    }

    renderUploadedFiles() {
        this.uploadedFilesDiv.innerHTML = '';

        this.uploadedFiles.forEach((file, index) => {
            const fileDiv = document.createElement('div');
            fileDiv.className = 'file-pill';

            const infoDiv = document.createElement('div');
            infoDiv.className = 'file-info';

            if (file.type && file.type.startsWith('image/')) {
                if (!file.previewUrl) {
                    file.previewUrl = URL.createObjectURL(file);
                }
                const thumb = document.createElement('img');
                thumb.className = 'file-thumb';
                thumb.src = file.previewUrl;
                thumb.alt = file.name;
                infoDiv.appendChild(thumb);
                fileDiv.classList.add('file-pill--image');
            } else {
                const icon = document.createElement('span');
                icon.className = 'file-icon';
                if (file.type && file.type.startsWith('audio/')) {
                    icon.textContent = 'AUDIO';
                } else if (file.type && file.type.includes('pdf')) {
                    icon.textContent = 'PDF';
                } else {
                    const extension = file.name.split('.').pop();
                    icon.textContent = extension ? extension.toUpperCase() : 'FILE';
                }
                infoDiv.appendChild(icon);
            }

            const fileName = document.createElement('span');
            fileName.className = 'file-name';
            fileName.textContent = file.name;
            infoDiv.appendChild(fileName);

            const removeBtn = document.createElement('button');
            removeBtn.innerHTML = '×';
            removeBtn.onclick = () => this.removeFile(index);

            fileDiv.appendChild(infoDiv);
            fileDiv.appendChild(removeBtn);
            this.uploadedFilesDiv.appendChild(fileDiv);
        });
    }

    async removeFile(index) {
        const fileToRemove = this.uploadedFiles[index];
        if (!fileToRemove) return;

        const apiKey = this.getApiKey();
        if (!apiKey) {
            return;
        }

        const isAudioFile = fileToRemove.type && fileToRemove.type.startsWith('audio/');

        try {
            this.setStatus('busy', `Removing ${fileToRemove.name}...`);
            
            const response = await this.apiClient.removeFile(
                fileToRemove.name,
                this.sessionId,
                apiKey
            );

            if (response.success) {
                const [removed] = this.uploadedFiles.splice(index, 1);
                if (removed && removed.previewUrl) {
                    URL.revokeObjectURL(removed.previewUrl);
                    delete removed.previewUrl;
                }
                
                if (isAudioFile && this.messageInput) {
                    this.messageInput.value = '';
                }
                
                this.renderUploadedFiles();
                this.setStatus('ok', 'File removed successfully');
            } else {
                this.setStatus('error', response.message || 'Failed to remove file');
            }
        } catch (error) {
            console.error('Remove file error:', error);
            this.setStatus('error', `Failed to remove file: ${error.message}`);
        }
    }

    scrollToBottom() {
        setTimeout(() => {
            this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
        }, 100);
    }

    // Audio/Image upload handlers
    async handleImageUpload(event) {
        this.abortActiveStream();
        const file = event.target.files[0];
        if (!file) return;

        const apiKey = this.getApiKey();
        if (!apiKey) {
            return;
        }

        try {
            this.setStatus('busy', `Uploading image ${file.name}...`);

            // Upload image to server immediately (same as document upload)
            const response = await this.apiClient.uploadDocument(file, this.sessionId, apiKey);

            if (response.success) {
                this.uploadedFiles.push(file);
                this.renderUploadedFiles();
                this.setStatus('ok', 'Image uploaded successfully');
            }
        } catch (error) {
            console.error('Image upload error:', error);
            alert(`Failed to upload image: ${error.message}`);
            this.setStatus('error', 'Image upload failed');
        }

        event.target.value = ''; // Reset input
    }

    async handleAudioUpload(event) {
        this.abortActiveStream();
        const file = event.target.files[0];
        if (!file) return;

        // Show loading state
        this.setStatus('busy', 'Transcribing audio...');

        try {
            const apiKey = this.getApiKey();
            if (!apiKey) {
                return;
            }

            // Transcribe audio
            const formData = new FormData();
            formData.append('audio', file);
            formData.append('api_key', apiKey);
            if (this.sessionId) {
                formData.append('session_id', this.sessionId);
            }

            const response = await fetch(`${CONFIG.API_URL}/api/chat/transcribe`, {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                throw new Error('Failed to transcribe audio');
            }

            const result = await response.json();

            // Set the transcribed text as the message
            this.messageInput.value = result.transcript;
            this.uploadedFiles.push(file);
            this.renderUploadedFiles();
            this.setStatus('ok', 'Audio transcribed successfully');

        } catch (error) {
            console.error('Audio transcription error:', error);
            alert('Failed to transcribe audio: ' + error.message);
            this.setStatus('error', 'Audio transcription failed');
        }

        event.target.value = ''; // Reset input
    }

    showAttachmentPreview(icon, name) {
        this.attachmentIcon.textContent = icon;
        this.attachmentName.textContent = name;
        this.attachmentPreview.classList.remove('hidden');
    }

    removeAttachment() {
        // Removed currentAttachment - images are now uploaded immediately
        this.attachmentPreview.classList.add('hidden');
        this.imageFileInput.value = '';
        this.audioFileInput.value = '';
    }

    getPersonalityPrompt() {
        const personalities = {
            'helpful': 'You are a helpful AI assistant.',
            'professional': 'You are a professional AI assistant. Be formal, precise, and business-oriented in your responses.',
            'friendly': 'You are a friendly AI assistant. Be warm, casual, and approachable in your responses.',
            'concise': 'You are a concise AI assistant. Provide brief, to-the-point responses without unnecessary elaboration.',
            'creative': 'You are a creative AI assistant. Think outside the box and provide imaginative, innovative solutions.',
            'technical': 'You are a technical expert AI assistant. Provide detailed, accurate technical information with examples and best practices.'
        };

        const selected = this.personalitySelect.value;
        return personalities[selected] || personalities['helpful'];
    }

    getLanguage() {
        return this.languageSelect.value || 'English';
    }
}

// Initialize the app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.app = new AzazelApp();
});
