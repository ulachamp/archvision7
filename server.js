
const express = require("express");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "10kb" }));
app.use(express.static(path.join(__dirname, "public")));

app.post("/api/contact", async (req, res) => {
  try {
    const { name, phone, message } = req.body;

    if (
      typeof name !== "string" ||
      typeof phone !== "string" ||
      typeof message !== "string" ||
      !name.trim() ||
      !phone.trim() ||
      !message.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Barcha maydonlarni to'ldiring."
      });
    }

    if (
      name.length > 100 ||
      phone.length > 30 ||
      message.length > 2000
    ) {
      return res.status(400).json({
        success: false,
        message: "Ma'lumotlar juda uzun."
      });
    }

    const token = process.env.BOT_TOKEN;
    const chatId = process.env.CHAT_ID;

    if (!token || !chatId) {
      return res.status(500).json({
        success: false,
        message: "Server sozlamalari to'liq emas."
      });
    }

    const escapeHTML = (text) =>
      text.replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      })[char]);

    const text = `
<b>ARCHVISION.7 — YANGI MUROJAAT</b>

👤 <b>Ism:</b> ${escapeHTML(name.trim())}
📞 <b>Telefon:</b> ${escapeHTML(phone.trim())}

📝 <b>Xabar:</b>
${escapeHTML(message.trim())}
`;

    const response = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: "HTML"
        })
      }
    );

    const result = await response.json();

    if (!result.ok) {
      throw new Error("Telegram xabarni yubora olmadi.");
    }

    res.json({
      success: true,
      message: "Xabaringiz muvaffaqiyatli yuborildi!"
    });

  } catch (error) {
    console.error("Contact error:", error.message);

    res.status(500).json({
      success: false,
      message: "Xabar yuborilmadi. Keyinroq urinib ko'ring."
    });
  }
});

app.listen(PORT, () => {
  console.log(`ARCHVISION server: http://localhost:${PORT}`);
});
