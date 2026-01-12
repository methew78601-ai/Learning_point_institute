class AIAssistant {
    constructor() {
        // DOM Elements
        this.chatButton = document.getElementById('aiAssistantButton');
        this.chatContainer = document.getElementById('aiAssistant');
        this.chatMessages = document.getElementById('chatMessages');
        this.userInput = document.getElementById('userInput');
        this.sendButton = document.getElementById('sendButton');
        this.closeButton = document.getElementById('closeChat');
        this.typingIndicator = document.getElementById('typingIndicator');

        // State
        this.isOpen = false;
        this.isTyping = false;

        // Event Listeners
        this.initializeEventListeners();
        
        // Initial welcome message
        this.addWelcomeMessage();
    }

    initializeEventListeners() {
        // Toggle chat window
        this.chatButton.addEventListener('click', () => this.toggleChat());
        this.closeButton.addEventListener('click', () => this.toggleChat(false));

        // Send message on button click or Enter key
        this.sendButton.addEventListener('click', () => this.handleSendMessage());
        this.userInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.handleSendMessage();
            }
        });
    }

    toggleChat(forceClose) {
        this.isOpen = forceClose === false ? false : !this.isOpen;
        
        if (this.isOpen) {
            this.chatContainer.classList.add('visible');
            this.userInput.focus();
        } else {
            this.chatContainer.classList.remove('visible');
        }
    }

    async handleSendMessage() {
        const message = this.userInput.value.trim();
        if (!message || this.isTyping) return;

        // Add user message to chat
        this.addMessage(message, 'user');
        this.userInput.value = '';
        
        // Show typing indicator
        this.showTypingIndicator();
        
        try {
            // Send message to backend
            const aiResponse = await this.sendToAI(message);
            
            // Simulate typing delay
            await new Promise(resolve => setTimeout(resolve, 1000));
            
            // Add AI response to chat
            this.addMessage(aiResponse, 'ai');
        } catch (error) {
            console.error('Error:', error);
            this.addMessage('Sorry, I encountered an error. Please try again later.', 'ai');
        } finally {
            this.hideTypingIndicator();
        }
    }

    async sendToAI(message) {
        try {
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ message })
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            return data.reply || "I'm not sure how to respond to that.";
        } catch (error) {
            console.error('Error sending message to AI:', error);
            throw error;
        }
    }

    addMessage(text, sender) {
        const messageDiv = document.createElement('div');
        messageDiv.classList.add('message', `${sender}-message`);
        messageDiv.textContent = text;
        
        this.chatMessages.appendChild(messageDiv);
        this.scrollToBottom();
    }

    showTypingIndicator() {
        this.isTyping = true;
        this.typingIndicator.classList.add('visible');
        this.scrollToBottom();
    }

    hideTypingIndicator() {
        this.isTyping = false;
        this.typingIndicator.classList.remove('visible');
    }

    scrollToBottom() {
        this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
    }

    addWelcomeMessage() {
        const welcomeMessage = "Hello! I'm your AI assistant. How can I help you today?";
        this.addMessage(welcomeMessage, 'ai');
    }
}

// Initialize the AI Assistant when the DOM is fully loaded
document.addEventListener('DOMContentLoaded', () => {
    const aiAssistant = new AIAssistant();
});
