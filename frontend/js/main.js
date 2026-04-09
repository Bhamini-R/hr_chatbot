document.addEventListener("DOMContentLoaded", () => {
    fetch("/api/faqs")
        .then(res => res.json())
        .then(data => {
            const list = document.getElementById("faq-list");
            list.innerHTML = "";
            if (data.length === 0) {
                list.innerHTML = "<p style='padding: 1rem; color: #64748b;'>No FAQs available yet.</p>";
            }
            data.forEach(faq => {
                const item = document.createElement("div");
                item.className = "faq-item";
                item.innerHTML = `<h3>${faq.question}</h3><p>${faq.answer}</p>`;
                item.addEventListener("click", () => item.classList.toggle("active"));
                list.appendChild(item);
            });
        }).catch(err => {
            document.getElementById("faq-list").innerHTML = "<p style='padding: 1rem;'>Error loading FAQs.</p>";
        });

    const chatForm = document.getElementById("chat-form");
    const queryInput = document.getElementById("query-input");
    const chatMessages = document.getElementById("chat-messages");

    function addMessage(msg, isUser=false) {
        const div = document.createElement("div");
        div.className = `message ${isUser ? 'user-msg' : 'system-msg'}`;
        div.innerHTML = `<div class="bubble">${msg}</div>`;
        chatMessages.appendChild(div);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    function addLoader() {
        const div = document.createElement("div");
        div.id = "typing";
        div.className = "message system-msg";
        div.innerHTML = `<div class="typing-indicator"><div class="dot"></div><div class="dot"></div><div class="dot"></div></div>`;
        chatMessages.appendChild(div);
        chatMessages.scrollTop = chatMessages.scrollHeight;
        return div;
    }

    chatForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const query = queryInput.value.trim();
        if(!query) return;

        addMessage(query, true);
        queryInput.value = "";
        
        const loader = addLoader();

        try {
            const res = await fetch("/api/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ query })
            });
            const data = await res.json();
            loader.remove();
            addMessage(data.response, false);
        } catch(error) {
            loader.remove();
            addMessage("Sorry, there was a system error processing your request.", false);
        }
    });
});
