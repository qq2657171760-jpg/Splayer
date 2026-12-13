"use strict";

const api = window.miniPlayerAPI;

document.querySelectorAll("[data-action]").forEach((button) => {
  button.addEventListener("click", () => api?.action(button.dataset.action));
});
document.querySelector(".info")?.addEventListener("dblclick", () => api?.action("open"));

api?.onState((state) => {
  const chinese = state?.language === "cn";
  document.documentElement.lang = chinese ? "zh-CN" : "en";
  document.getElementById("brand").textContent = chinese ? "SPLAYER · 迷你播放器" : "SPLAYER · MINI PLAYER";
  document.getElementById("title").textContent = state?.title || (chinese ? "暂无播放" : "Nothing playing");
  document.getElementById("artist").textContent = state?.artist || "Splayer";
  document.getElementById("lyrics").textContent = state?.lyricLine || (chinese ? "暂无歌词" : "No lyrics available");
  document.getElementById("status").textContent = state?.isPlaying
    ? (chinese ? "正在播放" : "Playing")
    : (chinese ? "已暂停" : "Paused");

  const toggle = document.getElementById("toggle");
  toggle.textContent = state?.isPlaying ? "Ⅱ" : "▶";
  toggle.title = state?.isPlaying ? (chinese ? "暂停" : "Pause") : (chinese ? "播放" : "Play");

  const previous = document.getElementById("previous");
  previous.title = chinese ? "上一首" : "Previous";
  previous.setAttribute("aria-label", previous.title);

  const next = document.getElementById("next");
  next.title = chinese ? "下一首" : "Next";
  next.setAttribute("aria-label", next.title);
});
