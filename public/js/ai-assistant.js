document.addEventListener('DOMContentLoaded', function () {
  const profile = {
    owner: 'Mohd Sahil',
    qualification: 'Graduate',
    certification: 'Bank BC & CSC Level',
    experienceYears: 7,
    age: 22,
    email: 'sahilsid7510@gmail.com',
    location: 'Jaspur, Uttarakhand, India',
    addressNote: 'Near Eid Gah, Behind Government Hospital',
    phone: '9997833393'
  };

  /* =============================
     MEMORY SYSTEM
  ============================== */
  let history = [];
  try {
    history = JSON.parse(localStorage.getItem('ai_history')) || [];
  } catch {
    history = [];
  }

  const remember = (sender, text) => {
    history.push({ sender, text, ts: Date.now() });
    if (history.length > 300) history = history.slice(-300);
    localStorage.setItem('ai_history', JSON.stringify(history));
  };

  /* =============================
     UI
  ============================== */
  const chatButton = document.createElement('button');
  chatButton.className = 'ai-chat-button';
  chatButton.textContent = '🤖 Talk with Us';

  const chatWindow = document.createElement('div');
  chatWindow.className = 'ai-chat-window';
  chatWindow.innerHTML = `
    <div class="ai-chat-header">
      <span>Learning Point Institute</span>
      <button class="ai-chat-close">×</button>
    </div>
    <div class="ai-chat-messages"></div>
    <div class="ai-chat-input">
      <input type="text" id="ai-chat-input" placeholder="Apna message likhein...">
      <button class="ai-chat-send">➤</button>
    </div>
  `;

  const wrapper = document.createElement('div');
  wrapper.className = 'ai-assistant';
  wrapper.append(chatButton, chatWindow);
  document.body.appendChild(wrapper);

  const messages = chatWindow.querySelector('.ai-chat-messages');
  const input = chatWindow.querySelector('#ai-chat-input');

  history.forEach(h => addMessage(h.text, h.sender));

  chatButton.onclick = () => {
    chatWindow.style.display = chatWindow.style.display === 'flex' ? 'none' : 'flex';
    input.focus();
  };
  chatWindow.querySelector('.ai-chat-close').onclick = () => (chatWindow.style.display = 'none');
  chatWindow.querySelector('.ai-chat-send').onclick = sendMessage;
  input.addEventListener('keypress', e => e.key === 'Enter' && sendMessage());

  function sendMessage() {
    const msg = input.value.trim();
    if (!msg) return;
    addMessage(msg, 'user');
    remember('user', msg);
    input.value = '';

    setTimeout(() => {
      const res = botReply(msg);
      addMessage(res, 'bot');
      remember('bot', res);
    }, 400);
  }

  function addMessage(text, sender) {
    const d = document.createElement('div');
    d.className = `ai-message ${sender}`;
    d.textContent = text;
    messages.appendChild(d);
    messages.scrollTop = messages.scrollHeight;
  }

  /* =============================
     BOT LOGIC
  ============================== */
  function botReply(message) {
    const m = message.toLowerCase();

    // greeting
    if (/(hi|hello|namaste)/.test(m)) {
      return 'Namaste 😊 Aap registration, courses, fees ya owner information ke baare me pooch sakte hain.';
    }

    // REGISTER KEYWORD → SHOW FULL PROCESS
    if (/(register|registration)/.test(m)) {
      return (
        '📝 Registration Process:\n' +
        '1️⃣ Sabse pehle center visit karein (offline) ya website open karein\n' +
        '2️⃣ Login page par jaakar "Register" button par click karein\n' +
        '3️⃣ Registration form me apni complete details bharein\n' +
        '4️⃣ ₹200 registration fees pay karein\n' +
        '5️⃣ Payment ke baad Roll Number generate hoga\n' +
        '6️⃣ Admit Card download kar sakte hain\n\n' +
        'Agar koi problem ho to direct contact karein.'
      );
    }

    // FEES
    if (/(fees|200|payment)/.test(m)) {
      return 'Registration fees ₹200 hai. Payment ke baad Roll Number aur Admit Card milta hai.';
    }

    // ROLL / ADMIT
    if (/(roll|admit)/.test(m)) {
      return 'Payment successful hone ke baad aapko Roll Number milega aur Admit Card generate ho jayega.';
    }

    // OWNER FULL INFORMATION
    if (/(owner|director|sahil|mohd sahil)/.test(m)) {
      return (
        '👤 Owner / Director Information:\n' +
        `Name: ${profile.owner}\n` +
        `Qualification: ${profile.qualification}\n` +
        `Certification: ${profile.certification}\n` +
        `Teaching Experience: ${profile.experienceYears} Years\n` +
        `Age: ${profile.age}\n` +
        `Email: ${profile.email}\n` +
        `Phone: ${profile.phone}\n` +
        `Location: ${profile.location}\n` +
        `Address: ${profile.addressNote}`
      );
    }

    // CONTACT
    if (/(contact|number|phone|call)/.test(m)) {
      return `📞 Contact Number: ${profile.phone}\n📧 Email: ${profile.email}`;
    }

    // LOCATION
    if (/(location|address|pata)/.test(m)) {
      return `📍 ${profile.location} (${profile.addressNote})`;
    }

    // DEFAULT
    return 'Kripya apna question clear likhein. Aap "register", "fees", "courses" ya "owner info" bhi likh sakte hain. Ya direct ${profile.phone} par contact karein.';
  }
});
