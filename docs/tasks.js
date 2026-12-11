// 25 個微行動任務（5 列 × 5 欄）與 SEL 五大核心能力
// 這個檔案同時給瀏覽器與伺服器使用；要改任務名稱、圖示或對應能力，改這裡即可。
(function (root) {
  var SEL = [
    { key: 'aware',  name: '自我覺察',     icon: '🪞', desc: '認識自己的情緒、想法與優點，知道「我現在怎麼了」。' },
    { key: 'manage', name: '自我管理',     icon: '🧘', desc: '調節壓力與情緒，照顧身體，一步步朝目標前進。' },
    { key: 'social', name: '社會覺察',     icon: '👀', desc: '看見身邊的人與環境，體會別人的付出與感受。' },
    { key: 'skills', name: '人際技巧',     icon: '🤝', desc: '用真誠的話語與傾聽，建立溫暖的人際連結。' },
    { key: 'decide', name: '負責任的決定', icon: '🧭', desc: '為自己、他人與環境做出好的選擇，養成好習慣。' }
  ];
  var TASKS = [
    { id: 1,  name: '五指呼吸法',     icon: '🖐️', sel: 'manage' },
    { id: 2,  name: '遠眺綠樹20秒',   icon: '🌳', sel: 'manage' },
    { id: 3,  name: '伸展動一動',     icon: '🤸', sel: 'manage' },
    { id: 4,  name: '睡前30分關機',   icon: '📵', sel: 'decide' },
    { id: 5,  name: '對鏡子微笑',     icon: '😊', sel: 'aware' },
    { id: 6,  name: '讚美自己一句',   icon: '🌟', sel: 'aware' },
    { id: 7,  name: '專心聽一首歌',   icon: '🎵', sel: 'aware' },
    { id: 8,  name: '替情緒取名字',   icon: '🏷️', sel: 'aware' },
    { id: 9,  name: '清空桌面2分鐘',  icon: '🧹', sel: 'manage' },
    { id: 10, name: '曬陽光3分鐘',    icon: '☀️', sel: 'manage' },
    { id: 11, name: '走樓梯代電梯',   icon: '🪜', sel: 'decide' },
    { id: 12, name: '寫下1件小確幸', icon: '📝', sel: 'aware' },
    { id: 13, name: '提早15分就寢',   icon: '🛏️', sel: 'decide' },
    { id: 14, name: '真誠讚美一人',   icon: '👏', sel: 'skills' },
    { id: 15, name: '問候久未聯絡友', icon: '📞', sel: 'skills' },
    { id: 16, name: '自備環保杯袋',   icon: '♻️', sel: 'decide' },
    { id: 17, name: '專心聽不打斷',   icon: '👂', sel: 'skills' },
    { id: 18, name: '感謝日常服務者', icon: '🙏', sel: 'social' },
    { id: 19, name: '走沒走過的小路', icon: '🛤️', sel: 'social' },
    { id: 20, name: '寫信給下月自己', icon: '💌', sel: 'manage' },
    { id: 21, name: '買點心獎勵自己', icon: '🍰', sel: 'manage' },
    { id: 22, name: '專心吃一頓飯',   icon: '🍚', sel: 'aware' },
    { id: 23, name: '分享一件開心事', icon: '💬', sel: 'skills' },
    { id: 24, name: '觀察被忽略善意', icon: '🔍', sel: 'social' },
    { id: 25, name: '找人一起做好事', icon: '🤲', sel: 'decide' }
  ];
  if (typeof module !== 'undefined' && module.exports) { module.exports = TASKS; }
  else { root.SEL = SEL; root.TASKS = TASKS; }
})(this);
