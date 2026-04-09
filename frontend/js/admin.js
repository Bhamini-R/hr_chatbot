document.addEventListener("DOMContentLoaded", () => {
    let token = localStorage.getItem("admin_token");
    if(token) {
        showDashboard();
        loadAdminFaqs();
    }

    const loginForm = document.getElementById("login-form");
    loginForm.addEventListener("submit", async(e) => {
        e.preventDefault();
        const username = document.getElementById("username").value;
        const password = document.getElementById("password").value;
        try {
            const res = await fetch("/api/admin/login", {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({username, password})
            });
            if(res.ok) {
                const data = await res.json();
                token = data.access_token;
                localStorage.setItem("admin_token", token);
                showDashboard();
                loadAdminFaqs();
            } else {
                document.getElementById("login-error").innerText = "Invalid credentials";
            }
        } catch(e) {
            document.getElementById("login-error").innerText = "Login failed.";
        }
    });

    const logoutBtn = document.getElementById("logout-btn");
    if(logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            localStorage.removeItem("admin_token");
            location.reload();
        });
    }

    // Navigation
    document.querySelectorAll(".nav-btn[data-target]").forEach(btn => {
        btn.addEventListener("click", (e) => {
            document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
            e.target.classList.add("active");
            document.querySelectorAll(".panel").forEach(p => p.style.display = "none");
            const targetId = e.target.getAttribute("data-target");
            document.getElementById(targetId).style.display = "block";

            if(targetId === "faq-section") loadAdminFaqs();
            if(targetId === "queries-section") loadQueries();
        });
    });

    function showDashboard() {
        document.getElementById("login-overlay").style.display = "none";
        document.getElementById("dashboard").style.display = "flex";
    }

    // Upload Document
    document.getElementById("upload-form").addEventListener("submit", async(e) => {
        e.preventDefault();
        const fileInput = document.getElementById("document-upload");
        const statusDiv = document.getElementById("upload-status");
        if(!fileInput.files[0]) return;

        const formData = new FormData();
        formData.append("file", fileInput.files[0]);

        statusDiv.innerHTML = "<p style='color:var(--primary); margin-top: 1rem;'>Processing and vectorizing PDF upload... This may take a moment.</p>";
        document.getElementById("upload-btn").disabled = true;

        try {
            const res = await fetch("/api/admin/upload_doc", {
                method: "POST",
                headers: { "Authorization": `Bearer ${token}` },
                body: formData
            });
            const data = await res.json();
            if(res.ok) {
                statusDiv.innerHTML = `<p style='color:green; margin-top: 1rem;'>Success! ${data.chunks_indexed} semantic chunks generated and indexed to Pinecone.</p>`;
                fileInput.value = '';
            } else {
                statusDiv.innerHTML = `<p style='color:red; margin-top: 1rem;'>Upload Error: ${data.detail}</p>`;
            }
        } catch(err) {
            statusDiv.innerHTML = `<p style='color:red; margin-top: 1rem;'>Uploading failed due to a network or server error.</p>`;
        } finally {
            document.getElementById("upload-btn").disabled = false;
        }
    });

    // Load FAQs
    let allFaqs = [];
    async function loadAdminFaqs() {
        try {
            const res = await fetch("/api/faqs");
            const data = await res.json();
            allFaqs = data;
            renderAdminFaqs(allFaqs);
        } catch(e){}
    }

    function renderAdminFaqs(list) {
         const tbody = document.getElementById("faq-admin-list");
         tbody.innerHTML = "";
         list.forEach(f => {
             const tr = document.createElement("tr");
             tr.innerHTML = `<td>${f.question}</td><td>${f.answer.substring(0, 100)}...</td>`;
             tbody.appendChild(tr);
         });
    }

    const faqFilter = document.getElementById("faq-filter");
    if(faqFilter) {
        faqFilter.addEventListener("input", (e) => {
            const val = e.target.value.toLowerCase();
            const filtered = allFaqs.filter(f => f.question.toLowerCase().includes(val) || f.answer.toLowerCase().includes(val));
            renderAdminFaqs(filtered);
        });
    }

    // Add FAQ
    document.getElementById("add-faq-form").addEventListener("submit", async(e) => {
        e.preventDefault();
        const question = document.getElementById("new-req-q").value;
        const answer = document.getElementById("new-req-a").value;
        try {
            const res = await fetch("/api/admin/faqs", {
                method: "POST",
                headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
                body: JSON.stringify({question, answer})
            });
            if(res.ok) {
                document.getElementById("new-req-q").value = '';
                document.getElementById("new-req-a").value = '';
                loadAdminFaqs();
            } else {
                alert("Failed to insert FAQ. Admin access might have expired.");
            }
        } catch(e){}
    });

    // Load Queries
    async function loadQueries() {
        try {
            const res = await fetch("/api/admin/queries", {
                headers: { "Authorization": `Bearer ${token}` }
            });
             if(!res.ok) return;
             const data = await res.json();
             const tbody = document.getElementById("queries-list");
             tbody.innerHTML = "";
             data.forEach(q => {
                 const tr = document.createElement("tr");
                 tr.innerHTML = `<td>${new Date(q.timestamp).toLocaleString()}</td><td>${q.user_query}</td><td style="font-size:0.85rem">${q.generated_response}</td>`;
                 tbody.appendChild(tr);
             });
        } catch(e){}
    }
});
