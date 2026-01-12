document.addEventListener('DOMContentLoaded', function() {
  // Create chat button
  const chatButton = document.createElement('button');
  chatButton.className = 'ai-chat-button';
  chatButton.innerHTML = '🤖';
  chatButton.title = 'AI Assistant';
  
  // Create chat window
  const chatWindow = document.createElement('div');
  chatWindow.className = 'ai-chat-window';
  chatWindow.innerHTML = `
    <div class="ai-chat-header">
      <span>EduTech Assistant</span>
      <button class="ai-chat-close">×</button>
    </div>
    <div class="ai-chat-messages">
      <div class="ai-message bot">
        Namaste! 😊 Welcome to EduTech Academy! Main aapki kaise help kar sakta hoon?
      </div>
    </div>
    <div class="ai-chat-input">
      <input type="text" placeholder="Type your message..." id="ai-chat-input">
      <button class="ai-chat-send">
        <i class="fas fa-paper-plane"></i>
      </button>
    </div>
  `;

  // Add elements to body
  const aiAssistant = document.createElement('div');
  aiAssistant.className = 'ai-assistant';
  aiAssistant.appendChild(chatButton);
  aiAssistant.appendChild(chatWindow);
  document.body.appendChild(aiAssistant);

  // Toggle chat window
  chatButton.addEventListener('click', function() {
    chatWindow.style.display = chatWindow.style.display === 'flex' ? 'none' : 'flex';
    document.getElementById('ai-chat-input').focus();
  });

  // Close chat window
  const closeButton = chatWindow.querySelector('.ai-chat-close');
  closeButton.addEventListener('click', function() {
    chatWindow.style.display = 'none';
  });

  // Handle send message
  const sendButton = chatWindow.querySelector('.ai-chat-send');
  const inputField = chatWindow.querySelector('#ai-chat-input');
  const messagesContainer = chatWindow.querySelector('.ai-chat-messages');

  function sendMessage() {
    const message = inputField.value.trim();
    if (message === '') return;

    // Add user message
    addMessage(message, 'user');
    inputField.value = '';

    // Show typing indicator
    const typingIndicator = document.createElement('div');
    typingIndicator.className = 'ai-message bot';
    typingIndicator.id = 'typing-indicator';
    typingIndicator.textContent = 'Typing...';
    messagesContainer.appendChild(typingIndicator);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;

    // Simulate bot response (replace with actual API call)
    setTimeout(() => {
      // Remove typing indicator
      const indicator = document.getElementById('typing-indicator');
      if (indicator) indicator.remove();
      
      // Get bot response
      const botResponse = getBotResponse(message);
      addMessage(botResponse, 'bot');
    }, 1000);
  }

  function addMessage(text, sender) {
    const messageElement = document.createElement('div');
    messageElement.className = `ai-message ${sender}`;
    messageElement.textContent = text;
    messagesContainer.appendChild(messageElement);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  // Send message on button click or Enter key
  sendButton.addEventListener('click', sendMessage);
  inputField.addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
      sendMessage();
    }
  });

  // Enhanced response logic
  function getBotResponse(message) {
    const lowerMessage = message.toLowerCase().trim();
    
    // Greetings - including informal and short forms
    if (/(hlo|hello|hi|hey|hy|namaste|namaskar|kaise ho|kaise hai|kya haal|kya hal)/.test(lowerMessage)) {
      const greetings = [
        'Namaste! 😊 EduTech Academy mein aapka swagat hai!',
        'Hello! Main aapki kaise madad kar sakta hoon?',
        'Namaskar! Kripya apna sawaal puchiye.'
      ];
      return greetings[Math.floor(Math.random() * greetings.length)];
    }
    
    // Time-based greetings
    if (/(good morning|shubh prabhat|suprabhat)/.test(lowerMessage)) {
      return 'Shubh prabhat! ☀️ Aaj aapko kaise help karun?';
    }
    if (/(good afternoon|shubh dopahar)/.test(lowerMessage)) {
      return 'Namaste! 🌤️ Aapka din shubh ho. Bataiye main aapki kaise madad kar sakta hoon?';
    }
    if (/(good evening|shubh sandhya|sham)/.test(lowerMessage)) {
      return 'Shubh sandhya! 🌙 Aapke liye main kya kar sakta hoon?';
    }

    // Website related
    if (/(website|site|webpage|page|ye kya hai|what is this)/.test(lowerMessage)) {
      return 'Ye EduTech Academy ka official website hai. Yahan aap humare courses ke baare mein jaan sakte hain, admission le sakte hain, ya humse contact kar sakte hain.';
    }

    // Courses
    if (/(course|class|subject|syllabus|padhai|sikhe|sikna)/.test(lowerMessage)) {
      return 'Humare yahan ye courses available hain:\n\n' +
        '💻 Programming\n' +
        '🌐 Web Development\n' +
        '🖥️ Computer Fundamentals\n' +
        '🎨 Graphic Design\n' +
        '📱 Digital Marketing\n' +
        '📊 Microsoft Office\n\n' +
        'Kya aap kisi specific course ke baare mein janna chahenge?';
    }

    // Fees
    if (/(fee|paisa|kharcha|cost|price|kitna lagta)/.test(lowerMessage)) {
      return 'Fees course aur duration ke according hoti hai. Exact details ke liye kripya hamare office mein contact karein ya phone karein: 9927065127';
    }

    // Timings
    if (/(time|samay|khula|band|opening|closing)/.test(lowerMessage)) {
      return 'Hamare institute ka samay:\n' +
        '📅 Monday - Friday\n' +
        '🕘 9:00 AM - 8:00 PM\n\n' +
        'Weekend par special batch bhi available hain. Details ke liye contact karein.';
    }

    // Contact
    if (/(contact|number|phone|call|email|address|pata|aana hai|aana h)/.test(lowerMessage)) {
      return 'Aap humse is tarah contact kar sakte hain:\n\n' +
        '📞 Phone: 9927065127\n' +
        '📧 Email: prayankchauhan775@gmail.com\n\n' +
        'Hum aapki kaunsi madad kar sakte hain?';
    }

    // Thank you
    if (/(thank|dhanyavad|shukriya|aabhar)/.test(lowerMessage)) {
      const thanks = [
        'Aapka swagat hai! 😊 Koi aur sawaal ho toh zaroor puchiye!',
        'Khushi hui aapki madad kar ke! Kuch aur janna ho toh bataiye.',
        'Aapka din shubh rahe! Koi aur sawaal ho toh pooch sakte hain.'
      ];
      return thanks[Math.floor(Math.random() * thanks.length)];
    }

    // Default response for unknown queries
    const defaultResponses = [
      'Mujhe maaf kijiye, main aapke sawaal ko samajh nahi paya. Kya aap thoda detail mein bata sakte hain?',
      'Kya aap apna sawaal kuch is tarah se puch sakte hain: "Course ke baare mein bataiye" ya "Admission kaise le?"',
      'Mujhe lagta hai main aapki baat sahi se samajh nahi paya. Kya aap phir se try kar sakte hain?'
    ];
    
    return defaultResponses[Math.floor(Math.random() * defaultResponses.length)];
  }
});
