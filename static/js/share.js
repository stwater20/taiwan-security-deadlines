(function () {
  'use strict';
  window.copyShareText = function (text, trigger) {
    var status = document.getElementById('share-status');
    var fallback = document.getElementById('share-fallback');
    var field = document.getElementById('share-url');
    function manual() {
      status.textContent = '無法自動複製，請使用下方文字框手動複製。';
      fallback.hidden = false;
      field.value = text;
      field.focus();
      field.select();
    }
    if (!navigator.clipboard || !navigator.clipboard.writeText) { manual(); return; }
    navigator.clipboard.writeText(text).then(function () {
      status.textContent = '已複製，可以貼到你想分享的地方。';
      fallback.hidden = true;
      if (trigger) {
        var original = trigger.textContent;
        trigger.textContent = '已複製';
        setTimeout(function () { trigger.textContent = original; }, 2000);
      }
    }, manual);
  };
  document.addEventListener('click', function (e) {
    var button = e.target.closest('[data-copy-target]');
    if (!button) return;
    var field = document.getElementById(button.getAttribute('data-copy-target'));
    if (field) window.copyShareText(field.value, button);
  });
})();
