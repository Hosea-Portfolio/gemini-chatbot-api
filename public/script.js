const form = document.getElementById("chat-form");
const input = document.getElementById("user-input");
const chatBox = document.getElementById("chat-box");
const submitButton = form.querySelector('button[type="submit"]');

let conversation = [];

/**
 * Append a message to the chat box.
 * @param {'user'|'bot'} sender
 * @param {string} text
 * @param {{thinking?: boolean}} [opts]
 * @returns {HTMLElement}
 */
function appendMessage(sender, text, opts = {}) {
  const msg = document.createElement("div");
  msg.classList.add("message", sender === "bot" ? "bot" : "user");
  msg.textContent = text;
  if (opts.thinking) {
    msg.classList.add("thinking");
    msg.dataset.thinking = "true";
  }
  chatBox.appendChild(msg);
  chatBox.scrollTop = chatBox.scrollHeight;
  return msg;
}

/**
 * Replace a temporary message element's content.
 * @param {HTMLElement} el
 * @param {string} text
 */
function replaceTempMessage(el, text) {
  if (!el) return;
  el.textContent = text;
  el.classList.remove("thinking");
  delete el.dataset.thinking;
  chatBox.scrollTop = chatBox.scrollHeight;
}

/**
 * Show an error message (replace thinking or append).
 * @param {HTMLElement|null} thinkingEl
 * @param {string} errorText
 */
function showErrorMessage(thinkingEl, errorText) {
  if (thinkingEl) {
    replaceTempMessage(thinkingEl, errorText);
  } else {
    appendMessage("bot", errorText);
  }
}

/**
 * Send conversation to backend and update UI.
 * @param {HTMLElement} thinkingEl
 */
async function sendConversation(thinkingEl) {
  const controller = new AbortController();
  const timeoutMs = 30000; // 30s
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const resp = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversation }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!resp.ok) {
      showErrorMessage(thinkingEl, "Failed to get response from server.");
      return;
    }

    let data;
    try {
      data = await resp.json();
    } catch (err) {
      showErrorMessage(thinkingEl, "Sorry, no response received.");
      return;
    }

    const result = typeof data?.result === "string" ? data.result.trim() : "";

    if (!result) {
      showErrorMessage(thinkingEl, "Sorry, no response received.");
      return;
    }

    // Replace thinking message with actual model reply and update conversation
    replaceTempMessage(thinkingEl, result);
    conversation.push({ role: "model", text: result });
  } catch (err) {
    if (err.name === "AbortError") {
      showErrorMessage(thinkingEl, "Request timed out. Please try again.");
    } else {
      showErrorMessage(thinkingEl, "Failed to get response from server.");
    }
  } finally {
    input.disabled = false;
    submitButton.disabled = false;
    input.focus();
  }
}

form.addEventListener("submit", function (e) {
  e.preventDefault();

  const userMessage = input.value.trim();
  if (!userMessage) return;

  // Append user message and update conversation
  appendMessage("user", userMessage);
  conversation.push({ role: "user", text: userMessage });

  // Clear input and disable while waiting
  input.value = "";
  input.disabled = true;
  submitButton.disabled = true;

  // Show temporary thinking message
  const thinkingEl = appendMessage("bot", "Thinking...", { thinking: true });

  // Send conversation to backend and handle response
  sendConversation(thinkingEl);
});
