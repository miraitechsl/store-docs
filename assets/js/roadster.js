/* MIRAI TECH Roadster — Vanilla JS interactions (no frameworks, no secrets in browser) */
(function () {
  'use strict';

  var LAUNCH_START_MS = Date.parse('2026-12-27T11:00:00-08:00');
  var LAUNCH_END_MS = Date.parse('2026-12-30T11:00:00-08:00');

  var MODELS = {
    'roadster-s1': { id: 'roadster-s1', name: 'Roadster S1', min: 600 },
    'roadster-r': { id: 'roadster-r', name: 'Roadster R', min: 1000 }
  };

  var INWORLD_GROUP_URI = 'secondlife:///app/group/00000000-0000-0000-0000-000000000000/about';
  var STEPS_KEY = 'mt-roadster-steps';

  // Production calls https://sl-owlet.shop; local hosts and ?env=staging call https://staging.sl-owlet.shop.
  // AI Studio preview (*.run.app) uses its local preview server. Override via window.ROADSTER_API_BASE if needed.
  var isAiStudioPreview = /\.run\.app$/i.test(window.location.hostname);
  var isLocalHost = /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname) || window.location.protocol === 'file:';
  var isStagingParam = /[?&]env=staging(?:&|$)/i.test(window.location.search);
  var API_BASE = (
    window.ROADSTER_API_BASE ||
    (isStagingParam ? 'https://staging.sl-owlet.shop' :
      (isAiStudioPreview ? '' :
        (isLocalHost ? 'https://staging.sl-owlet.shop' : 'https://sl-owlet.shop')))
  ).replace(/\/+$/, '');

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function fmtL(n) { return 'L$' + Math.round(Number(n) || 0).toLocaleString('en-US'); }
  function pad(n) { return String(Math.max(0, n)).padStart(2, '0'); }

  function showToast(msg) {
    var wrap = document.createElement('div');
    wrap.className = 'toast';
    wrap.setAttribute('role', 'status');
    var span = document.createElement('span');
    span.textContent = msg;
    wrap.appendChild(span);
    document.body.appendChild(wrap);
    setTimeout(function () { wrap.remove(); }, 2100);
  }

  function copyText(text, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        showToast(okMsg || 'Copied');
      }).catch(function () {
        showToast(okMsg || 'Copied');
      });
    } else {
      showToast(okMsg || 'Copied');
    }
  }

  function friendlyHttpError(status) {
    if (status === 401) return 'Your verification expired. Please request a new 6-digit code.';
    if (status === 403) return 'This request could not be completed from this page. Please refresh and try again.';
    if (status === 404) return 'We could not find what you requested. Please refresh and try again.';
    if (status === 409) return 'This request conflicts with an existing one. Please check your status and try again.';
    if (status === 429) return 'Too many attempts right now. Please wait a moment and try again.';
    if (status >= 500) return 'Something went wrong on our side. Please try again shortly.';
    return 'Something went wrong. Please try again.';
  }

  function sanitizeUserError(rawMsg, status) {
    var msg = typeof rawMsg === 'string' ? rawMsg.trim() : '';
    if (!msg) return friendlyHttpError(status);
    if (/\/api\/|COMMERCE_ALLOWED_ORIGINS|INWORLD_SECRET|KIOSK_SECRET|sl-owlet\.shop|verificationToken|productId|CORS|Origin not allowed|Browser origin|Failed to fetch|NetworkError|Load failed|ECONN|Mongo|TypeError|SyntaxError|Unexpected token|\bundefined\b/i.test(msg)) {
      return status ? friendlyHttpError(status) : 'Could not reach the server right now. Please try again in a moment.';
    }
    return msg;
  }

  function apiPost(path, body) {
    return fetch(API_BASE + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {})
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) {
          var err = new Error(sanitizeUserError(data && data.error, r.status));
          err.status = r.status;
          throw err;
        }
        return data;
      });
    }, function () {
      throw new Error('Could not reach the server right now. Please try again in a moment.');
    });
  }

  function normalizeAvatarInput(val) {
    return String(val || '').trim();
  }

  /* ---------- SLT Countdown ---------- */
  function initCountdowns() {
    var boxes = $$('[data-countdown]');
    if (!boxes.length) return;

    function tick() {
      var now = Date.now();
      var phase = 'live';
      var diff = LAUNCH_END_MS - now;
      if (now < LAUNCH_START_MS) {
        phase = 'upcoming';
        diff = LAUNCH_START_MS - now;
      } else if (now >= LAUNCH_END_MS) {
        phase = 'ended';
        diff = 0;
      }
      var secs = Math.max(0, Math.floor(diff / 1000));
      var d = Math.floor(secs / 86400);
      var h = Math.floor((secs % 86400) / 3600);
      var m = Math.floor((secs % 3600) / 60);
      var s = secs % 60;

      boxes.forEach(function (box) {
        var labelEl = box.querySelector('[data-cd-label]');
        var valueEl = box.querySelector('[data-cd-value]');
        if (labelEl) {
          labelEl.textContent = phase === 'upcoming'
            ? 'Opens in'
            : phase === 'live'
              ? 'Event closes in'
              : 'Launch event closed';
        }
        if (!valueEl) return;
        if (phase === 'ended') {
          valueEl.textContent = 'Check your status or Discord';
          return;
        }
        if (box.dataset.countdown === 'compact') {
          valueEl.textContent = (d > 0 ? d + 'd ' : '') + pad(h) + 'h ' + pad(m) + 'm ' + pad(s) + 's';
        } else {
          valueEl.textContent = '';
          var parts = [];
          if (d > 0) parts.push([pad(d), 'd']);
          parts.push([pad(h), 'h'], [pad(m), 'm'], [pad(s), 's']);
          parts.forEach(function (p) {
            var span = document.createElement('span');
            span.textContent = p[0];
            var sm = document.createElement('small');
            sm.textContent = p[1];
            span.appendChild(sm);
            valueEl.appendChild(span);
          });
        }
      });
    }

    tick();
    setInterval(tick, 1000);
  }

  /* ---------- Simplified "See how it works" panel ---------- */
  function initPriceExplainer() {
    var root = $('#price-explainer');
    if (!root) return;

    var model = 'roadster-s1';
    var slider = $('#exp-slider');
    var tabs = $$('[data-exp-model]', root);
    var clearedLabel = $('#exp-cleared-val');
    var userLabel = $('#exp-user-val');
    var minLabel = $('#exp-min-val');
    var maxLabel = $('#exp-max-val');
    var outStatus = $('#exp-out-status');
    var outPay = $('#exp-out-pay');
    var outRefund = $('#exp-out-refund');
    var whyEl = $('#exp-why');

    function getUserBid() {
      if (model === 'roadster-r') {
        var rEl = $('#price-r');
        var rv = rEl ? Number(rEl.value) : 1500;
        return Number.isFinite(rv) && rv >= 1000 ? Math.round(rv) : 1500;
      }
      var sEl = $('#price-s1');
      var sv = sEl ? Number(sEl.value) : 950;
      return Number.isFinite(sv) && sv >= 600 ? Math.round(sv) : 950;
    }

    function render() {
      var min = MODELS[model].min;
      var units = model === 'roadster-r' ? 15 : 25;
      var name = MODELS[model].name;
      var userMax = getUserBid();
      var scaleMax = Math.max(userMax + 400, min + 800);

      slider.min = String(min);
      slider.max = String(scaleMax);
      var cleared = Math.min(Math.max(Number(slider.value) || min, min), scaleMax);
      slider.value = String(cleared);

      clearedLabel.textContent = fmtL(cleared);
      userLabel.textContent = fmtL(userMax);
      minLabel.textContent = fmtL(min);
      maxLabel.textContent = fmtL(scaleMax);

      if (cleared < userMax) {
        var diff = userMax - cleared;
        outStatus.textContent = 'Roadster secured';
        outStatus.className = 'rd-metric-val pay';
        outPay.textContent = fmtL(cleared);
        outRefund.textContent = fmtL(diff);
        outRefund.className = 'rd-metric-val refund';
        if (whyEl) {
          whyEl.textContent =
            'Why: Your offer of ' + fmtL(userMax) + ' ranks within the ' + units +
            ' available ' + name + ' units, and everyone confirmed pays the same final price (' +
            fmtL(cleared) + '). The ' + fmtL(diff) + ' above that final price is highlighted and refunded automatically.';
        }
      } else if (cleared === userMax) {
        outStatus.textContent = 'Roadster secured';
        outStatus.className = 'rd-metric-val pay';
        outPay.textContent = fmtL(cleared);
        outRefund.textContent = 'L$0';
        outRefund.className = 'rd-metric-val';
        if (whyEl) {
          whyEl.textContent =
            'Why: Your offer matches the final shared price (' + fmtL(cleared) +
            ') and lands within the ' + units + ' available ' + name +
            ' units, so you secure your Roadster at the exact amount you entered.';
        }
      } else {
        outStatus.textContent = 'Full refund — no car';
        outStatus.className = 'rd-metric-val refund';
        outPay.textContent = 'L$0';
        outRefund.textContent = fmtL(userMax);
        outRefund.className = 'rd-metric-val refund';
        if (whyEl) {
          whyEl.textContent =
            'Why: The final shared price (' + fmtL(cleared) +
            ') settled higher than your offer (' + fmtL(userMax) +
            '), meaning all ' + units + ' available ' + name +
            ' units went to higher offers. You do not get the car and your entire ' +
            fmtL(userMax) + ' is refunded automatically.';
        }
      }
    }

    tabs.forEach(function (btn) {
      btn.addEventListener('click', function () {
        model = btn.dataset.expModel;
        tabs.forEach(function (b) { b.classList.toggle('active', b === btn); });
        slider.value = model === 'roadster-r' ? '1150' : '720';
        render();
      });
    });

    slider.addEventListener('input', render);
    var s1El = $('#price-s1');
    var rEl = $('#price-r');
    if (s1El) s1El.addEventListener('input', render);
    if (rEl) rEl.addEventListener('input', render);

    var qp = new URLSearchParams(window.location.search).get('model');
    if (qp === 'roadster-r') {
      model = 'roadster-r';
      slider.value = '1150';
      tabs.forEach(function (b) { b.classList.toggle('active', b.dataset.expModel === model); });
    }
    render();
  }

  /* ---------- /roadster/buy workflow ---------- */
  function initBuyPage() {
    var form = $('#bid-form');
    if (!form) return;

    var step1Check = $('#step-1-check');
    var step2Check = $('#step-2-check');
    var copyGroupBtn = $('#copy-group-btn');
    var step1Badge = $('#badge-1');
    var step2Badge = $('#badge-2');
    var step3Badge = $('#badge-3');
    var navBadge1 = $('#nav-badge-1');
    var navBadge2 = $('#nav-badge-2');
    var navBadge3 = $('#nav-badge-3');

    // In-memory verification state (never stored in localStorage)
    var verification = {
      token: null,
      username: null,
      avatarId: null
    };
    var receiptPollTimer = null;
    var receiptPollStartedAt = 0;

    function stopReceiptPolling() {
      if (receiptPollTimer) {
        clearInterval(receiptPollTimer);
        receiptPollTimer = null;
      }
    }

    var previewBanner = $('#preview-banner');
    var modeNotice = $('#mode-notice');
    var selection = 'roadster-s1';
    var modelTabs = $$('[data-model-tab]');
    var cardS1 = $('#card-input-s1');
    var cardR = $('#card-input-r');
    var s1Input = $('#price-s1');
    var rInput = $('#price-r');
    var avatarInput = $('#avatar-name');
    var sendCodeBtn = $('#send-code-btn');
    var codeGroup = $('#code-group');
    var codeInput = $('#verify-code');
    var verifyCodeBtn = $('#verify-code-btn');
    var verifyMsg = $('#verify-msg');
    var verifiedBox = $('#verified-box');
    var verifiedNameEl = $('#verified-name');
    var changeAvatarBtn = $('#change-avatar-btn');
    var submitBtn = $('#submit-bid-btn');
    var formError = $('#bid-error');
    var receiptBox = $('#bid-receipt');
    var preSubmitCallout = $('#pre-submit-callout');
    var editAgainBtn = $('#edit-again-btn');

    function setBadgeDone(el, num, done) {
      if (!el) return;
      el.classList.toggle('done', !!done);
      el.textContent = done ? '✓' : String(num);
    }

    function loadSteps() {
      try {
        var raw = localStorage.getItem(STEPS_KEY);
        if (!raw) return;
        var data = JSON.parse(raw);
        if (step1Check) step1Check.checked = !!data.step1;
        if (step2Check) step2Check.checked = !!data.step2;
      } catch (e) {}
    }

    function saveSteps() {
      var s1 = step1Check && step1Check.checked;
      var s2 = step2Check && step2Check.checked;
      setBadgeDone(step1Badge, 1, s1);
      setBadgeDone(navBadge1, 1, s1);
      setBadgeDone(step2Badge, 2, s2);
      setBadgeDone(navBadge2, 2, s2);
      try {
        localStorage.setItem(STEPS_KEY, JSON.stringify({ step1: !!s1, step2: !!s2 }));
      } catch (e) {}
    }

    loadSteps();
    saveSteps();
    if (step1Check) step1Check.addEventListener('change', saveSteps);
    if (step2Check) step2Check.addEventListener('change', saveSteps);
    if (copyGroupBtn) {
      copyGroupBtn.addEventListener('click', function () {
        copyText(INWORLD_GROUP_URI, 'In-world group link copied');
      });
    }

    function updateSelection(next) {
      selection = next;
      modelTabs.forEach(function (t) {
        var on = t.dataset.modelTab === selection;
        t.classList.toggle('active', on);
        t.setAttribute('aria-selected', String(on));
      });
      var showS1 = selection === 'roadster-s1' || selection === 'both';
      var showR = selection === 'roadster-r' || selection === 'both';
      cardS1.hidden = !showS1;
      cardR.hidden = !showR;
      formError.hidden = true;
    }

    var qp = new URLSearchParams(window.location.search).get('model');
    if (qp === 'roadster-r' || qp === 'roadster-s1' || qp === 'both') {
      updateSelection(qp);
    } else {
      updateSelection('roadster-s1');
    }

    modelTabs.forEach(function (t) {
      t.addEventListener('click', function () { updateSelection(t.dataset.modelTab); });
    });

    // Check server integration mode
    fetch(API_BASE + '/api/commerce/config?group=roadster').then(function (r) { return r.json(); }).then(function (cfg) {
      if (cfg && cfg.mode === 'preview' && previewBanner) {
        previewBanner.hidden = false;
      }
    }).catch(function () {});

    function clearVerification() {
      stopReceiptPolling();
      verification = { token: null, username: null, avatarId: null };
      verifiedBox.hidden = true;
      avatarInput.disabled = false;
      sendCodeBtn.hidden = false;
      sendCodeBtn.disabled = false;
      submitBtn.disabled = true;
    }

    changeAvatarBtn.addEventListener('click', function () {
      clearVerification();
      codeGroup.hidden = true;
      codeInput.value = '';
      verifyMsg.hidden = true;
    });

    sendCodeBtn.addEventListener('click', function () {
      var username = normalizeAvatarInput(avatarInput.value);
      verifyMsg.hidden = true;
      if (!username) {
        verifyMsg.textContent = 'Enter your Second Life username first (for example: jane.resident).';
        verifyMsg.className = 'rd-error';
        verifyMsg.hidden = false;
        avatarInput.focus();
        return;
      }
      sendCodeBtn.disabled = true;
      sendCodeBtn.textContent = 'Sending...';
      apiPost('/api/otp/request', {
        username: username,
        purpose: 'order',
        label: 'MIRAI TECH Roadster'
      }).then(function (data) {
        codeGroup.hidden = false;
        sendCodeBtn.textContent = 'Resend code';
        sendCodeBtn.disabled = false;
        var msg = 'A 6-digit verification code has been sent to your avatar in Second Life. It expires in 10 minutes.';
        if (data && data.previewCode) {
          msg = 'Preview mode active. Enter code: ' + data.previewCode;
          if (modeNotice) {
            modeNotice.textContent = 'Test code: ' + data.previewCode;
            modeNotice.hidden = false;
          }
        }
        verifyMsg.textContent = msg;
        verifyMsg.className = 'rd-success-text';
        verifyMsg.hidden = false;
        codeInput.focus();
      }).catch(function (err) {
        sendCodeBtn.textContent = 'Send verification code';
        sendCodeBtn.disabled = false;
        verifyMsg.textContent = err.message;
        verifyMsg.className = 'rd-error';
        verifyMsg.hidden = false;
      });
    });

    verifyCodeBtn.addEventListener('click', function () {
      var username = normalizeAvatarInput(avatarInput.value);
      var code = String(codeInput.value || '').trim();
      verifyMsg.hidden = true;
      if (!/^\d{6}$/.test(code)) {
        verifyMsg.textContent = 'Enter the 6-digit numeric code sent to your avatar.';
        verifyMsg.className = 'rd-error';
        verifyMsg.hidden = false;
        codeInput.focus();
        return;
      }
      verifyCodeBtn.disabled = true;
      verifyCodeBtn.textContent = 'Verifying...';
      apiPost('/api/otp/verify', {
        username: username,
        code: code
      }).then(function (data) {
        verification.token = data.verificationToken;
        verification.username = data.username;
        verification.avatarId = data.avatarId;

        avatarInput.disabled = true;
        sendCodeBtn.hidden = true;
        codeGroup.hidden = true;
        if (modeNotice) modeNotice.hidden = true;
        verifiedNameEl.textContent = data.username;
        verifiedBox.hidden = false;
        verifyMsg.hidden = true;
        submitBtn.disabled = false;
        showToast('Avatar verified');
      }).catch(function (err) {
        verifyCodeBtn.textContent = 'Verify code';
        verifyCodeBtn.disabled = false;
        verifyMsg.textContent = err.message;
        verifyMsg.className = 'rd-error';
        verifyMsg.hidden = false;
      });
    });

    function findMatchingEntry(entries, item) {
      var list = Array.isArray(entries) ? entries : [];
      var i;
      if (item.paymentId) {
        for (i = 0; i < list.length; i++) {
          if (list[i].paymentId && list[i].paymentId === item.paymentId) return list[i];
        }
      }
      for (i = 0; i < list.length; i++) {
        if (list[i].productId === item.productId && Number(list[i].amount) === Number(item.amount)) {
          return list[i];
        }
      }
      return null;
    }

    function renderReceipt(data) {
      stopReceiptPolling();
      receiptBox.textContent = '';

      var head = document.createElement('div');
      head.className = 'rd-status-top';
      var titleWrap = document.createElement('div');
      var kicker = document.createElement('p');
      kicker.className = 'rd-kicker';
      kicker.textContent = 'Pending payment created for your in-world terminal';
      var h3 = document.createElement('h3');
      h3.style.margin = '0';
      h3.textContent = 'Ready to pay at the kiosk';
      titleWrap.appendChild(kicker);
      titleWrap.appendChild(h3);
      var refEl = document.createElement('span');
      refEl.className = 'mono-num';
      refEl.style.fontSize = '0.85rem';
      refEl.style.color = 'var(--ink-soft)';
      refEl.textContent = 'Avatar: ' + data.username;
      head.appendChild(titleWrap);
      head.appendChild(refEl);
      receiptBox.appendChild(head);

      var trackedItems = [];
      var list = document.createElement('div');
      list.className = 'rd-status-list';
      (data.payments || []).forEach(function (item) {
        var card = document.createElement('div');
        card.className = 'rd-status-grid';
        var statusValEl = null;

        var fields = [
          ['Model', item.productName || item.modelName, ''],
          ['Your max price', fmtL(item.amount), 'mono'],
          ['Payment status', 'Pending at in-world kiosk', 'warn'],
          ['Payment ID', item.paymentId, 'mono']
        ];
        fields.forEach(function (f, idx) {
          var cell = document.createElement('div');
          var lbl = document.createElement('span');
          lbl.className = 'rd-status-label';
          lbl.textContent = f[0];
          var val = document.createElement('span');
          val.className = 'rd-status-value ' + f[2];
          val.textContent = f[1];
          if (idx === 2) statusValEl = val;
          cell.appendChild(lbl);
          cell.appendChild(val);
          card.appendChild(cell);
        });
        list.appendChild(card);
        trackedItems.push({
          paymentId: item.paymentId,
          productId: item.productId,
          productName: item.productName || item.modelName,
          amount: item.amount,
          status: 'pending',
          statusEl: statusValEl
        });
      });
      receiptBox.appendChild(list);

      var callout = document.createElement('div');
      callout.className = 'rd-action-callout';
      callout.setAttribute('role', 'region');
      callout.setAttribute('aria-label', 'Next step');
      var calloutLabel = document.createElement('span');
      calloutLabel.className = 'rd-callout-label';
      calloutLabel.textContent = 'Next step — required to lock in your offer';
      var calloutText = document.createElement('p');
      calloutText.className = 'rd-callout-text';
      calloutText.textContent = 'Rez your Delivery / Redelivery Terminal in Second Life and click "Make a Payment" to confirm your L$ hold.';
      var calloutSub = document.createElement('p');
      calloutSub.className = 'rd-callout-sub';
      calloutSub.textContent = 'Pending payment requests stay open for 15 minutes at the kiosk. This page updates automatically once paid.';
      callout.appendChild(calloutLabel);
      callout.appendChild(calloutText);
      callout.appendChild(calloutSub);
      receiptBox.appendChild(callout);

      var actions = document.createElement('div');
      actions.className = 'actions';
      var checkLink = document.createElement('a');
      checkLink.href = '../check/';
      checkLink.className = 'btn primary sm';
      checkLink.textContent = 'Check order status';
      var refreshBtn = document.createElement('button');
      refreshBtn.type = 'button';
      refreshBtn.className = 'btn ghost sm';
      refreshBtn.textContent = 'Refresh status';
      var editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn ghost sm';
      editBtn.textContent = 'Submit another offer';
      editBtn.addEventListener('click', function () {
        stopReceiptPolling();
        receiptBox.hidden = true;
        form.hidden = false;
        if (preSubmitCallout) preSubmitCallout.hidden = false;
      });
      actions.appendChild(checkLink);
      actions.appendChild(refreshBtn);
      actions.appendChild(editBtn);
      receiptBox.appendChild(actions);

      var announcedPaid = false;
      var pollBusy = false;

      function applyReceiptSummary() {
        var paidCount = 0;
        var pendingCount = 0;
        var expiredCount = 0;
        var pendingNames = [];

        trackedItems.forEach(function (it) {
          if (it.status === 'paid') paidCount += 1;
          else if (it.status === 'expired') expiredCount += 1;
          else {
            pendingCount += 1;
            pendingNames.push(it.productName);
          }
        });

        if (trackedItems.length > 0 && paidCount === trackedItems.length) {
          kicker.textContent = 'Confirmed at your in-world terminal';
          h3.textContent = 'Payment confirmed';
          calloutLabel.textContent = 'Payment complete — offer locked in';
          calloutText.textContent = 'Your L$ hold is confirmed and recorded.';
          calloutSub.textContent = 'No further kiosk action is needed. Check your order status after launch close for final pricing and any automatic refund.';
          refreshBtn.hidden = true;
          stopReceiptPolling();
          if (!announcedPaid) {
            announcedPaid = true;
            showToast('Kiosk payment confirmed');
          }
        } else if (pendingCount === 0 && expiredCount > 0) {
          kicker.textContent = 'Kiosk request closed';
          h3.textContent = paidCount > 0 ? 'Some requests paid, others expired' : 'Payment request expired';
          calloutLabel.textContent = 'Action needed';
          calloutText.textContent = 'The 15-minute window expired before payment was confirmed.';
          calloutSub.textContent = 'Submit another offer to reopen a payment request at the kiosk.';
          refreshBtn.hidden = true;
          stopReceiptPolling();
        } else if (paidCount > 0 && pendingCount > 0) {
          kicker.textContent = 'Partially confirmed at your in-world terminal';
          h3.textContent = 'Waiting on remaining payment';
          calloutLabel.textContent = 'Next step — finish remaining payment';
          calloutText.textContent = 'Still waiting for: ' + pendingNames.join(', ') + '. Click "Make a Payment" on your terminal.';
          calloutSub.textContent = 'This page updates automatically once paid.';
        }
      }

      function pollReceipt(isManual) {
        if (!verification.token || pollBusy) return;
        if (!isManual && Date.now() - receiptPollStartedAt > 15 * 60e3) {
          stopReceiptPolling();
          return;
        }
        pollBusy = true;
        if (isManual) {
          refreshBtn.disabled = true;
          refreshBtn.textContent = 'Checking...';
        }
        apiPost('/api/commerce/status/check', {
          verificationToken: verification.token,
          group: 'roadster'
        }).then(function (statusData) {
          var changed = false;
          trackedItems.forEach(function (it) {
            if (it.status !== 'pending') return;
            var match = findMatchingEntry(statusData && statusData.entries, it);
            if (!match) return;
            if (match.paymentStatus === 'paid') {
              it.status = 'paid';
              if (it.statusEl) {
                it.statusEl.textContent = 'Paid at kiosk';
                it.statusEl.className = 'rd-status-value ok';
              }
              changed = true;
            } else if (match.paymentStatus === 'expired') {
              it.status = 'expired';
              if (it.statusEl) {
                it.statusEl.textContent = 'Expired at kiosk';
                it.statusEl.className = 'rd-status-value warn';
              }
              changed = true;
            }
          });
          if (changed) applyReceiptSummary();
          else if (isManual) showToast('Still waiting for kiosk payment');
        }).catch(function (err) {
          if (err && err.status === 401) {
            stopReceiptPolling();
            if (isManual) showToast('Verification expired. Check status to refresh.');
          }
        }).finally(function () {
          pollBusy = false;
          if (isManual && !refreshBtn.hidden) {
            refreshBtn.disabled = false;
            refreshBtn.textContent = 'Refresh status';
          }
        });
      }

      refreshBtn.addEventListener('click', function () { pollReceipt(true); });

      if (verification.token && trackedItems.length > 0) {
        receiptPollStartedAt = Date.now();
        receiptPollTimer = setInterval(function () { pollReceipt(false); }, 6000);
      }

      form.hidden = true;
      if (preSubmitCallout) preSubmitCallout.hidden = true;
      receiptBox.hidden = false;
      setBadgeDone(step3Badge, 3, true);
      setBadgeDone(navBadge3, 3, true);
    }

    if (editAgainBtn) {
      editAgainBtn.addEventListener('click', function () {
        stopReceiptPolling();
        receiptBox.hidden = true;
        form.hidden = false;
        if (preSubmitCallout) preSubmitCallout.hidden = false;
      });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      formError.hidden = true;

      if (!verification.token) {
        formError.textContent = 'Please verify your Second Life avatar with the 6-digit code first.';
        formError.hidden = false;
        return;
      }

      var items = [];
      if (selection === 'roadster-s1' || selection === 'both') {
        var s1 = Number(s1Input.value);
        if (!Number.isSafeInteger(s1) || s1 < 600) {
          formError.textContent = 'Enter a whole number of at least L$600 for Roadster S1.';
          formError.hidden = false;
          s1Input.focus();
          return;
        }
        items.push({ productId: 'roadster-s1', amount: s1 });
      }
      if (selection === 'roadster-r' || selection === 'both') {
        var r = Number(rInput.value);
        if (!Number.isSafeInteger(r) || r < 1000) {
          formError.textContent = 'Enter a whole number of at least L$1,000 for Roadster R.';
          formError.hidden = false;
          rInput.focus();
          return;
        }
        items.push({ productId: 'roadster-r', amount: r });
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting...';
      apiPost('/api/commerce/orders', {
        verificationToken: verification.token,
        items: items
      }).then(function (data) {
        submitBtn.textContent = 'Submit to Payment Kiosk';
        submitBtn.disabled = false;
        showToast('Pending payment sent to kiosk');
        renderReceipt(data);
      }).catch(function (err) {
        submitBtn.textContent = 'Submit to Payment Kiosk';
        submitBtn.disabled = false;
        formError.textContent = err.message;
        formError.hidden = false;
      });
    });
  }

  /* ---------- /roadster/check page ---------- */
  function initCheckPage() {
    var sendBtn = $('#check-send-btn');
    if (!sendBtn) return;

    var avatarInput = $('#check-avatar');
    var codeGroup = $('#check-code-group');
    var codeInput = $('#check-code');
    var submitBtn = $('#check-submit-btn');
    var msgEl = $('#check-msg');
    var resultsWrap = $('#check-results');
    var previewBanner = $('#check-preview-banner');
    var checkToken = null;
    var checkPollTimer = null;
    var checkPollStartedAt = 0;
    var lastPaidCount = 0;

    function stopCheckPolling() {
      if (checkPollTimer) {
        clearInterval(checkPollTimer);
        checkPollTimer = null;
      }
    }

    fetch(API_BASE + '/api/commerce/config?group=roadster').then(function (r) { return r.json(); }).then(function (cfg) {
      if (cfg && cfg.mode === 'preview' && previewBanner) {
        previewBanner.hidden = false;
      }
    }).catch(function () {});

    sendBtn.addEventListener('click', function () {
      var username = normalizeAvatarInput(avatarInput.value);
      msgEl.hidden = true;
      if (!username) {
        msgEl.textContent = 'Enter your Second Life username first.';
        msgEl.className = 'rd-error';
        msgEl.hidden = false;
        avatarInput.focus();
        return;
      }
      sendBtn.disabled = true;
      sendBtn.textContent = 'Sending...';
      apiPost('/api/otp/request', {
        username: username,
        purpose: 'status',
        label: 'MIRAI TECH Roadster'
      }).then(function (data) {
        codeGroup.hidden = false;
        sendBtn.textContent = 'Resend code';
        sendBtn.disabled = false;
        var text = 'A 6-digit code has been sent to your avatar in Second Life.';
        if (data && data.previewCode) {
          text = 'Preview mode active. Enter code: ' + data.previewCode;
        }
        msgEl.textContent = text;
        msgEl.className = 'rd-success-text';
        msgEl.hidden = false;
        codeInput.focus();
      }).catch(function (err) {
        sendBtn.textContent = 'Send 6-digit code';
        sendBtn.disabled = false;
        msgEl.textContent = err.message;
        msgEl.className = 'rd-error';
        msgEl.hidden = false;
      });
    });

    function renderResults(data) {
      resultsWrap.textContent = '';

      var hasPending = Array.isArray(data.entries) && data.entries.some(function (e) {
        return e.paymentStatus === 'pending';
      });

      var header = document.createElement('div');
      header.className = 'rd-section-head';
      header.style.marginBottom = '1rem';
      var headCopy = document.createElement('div');
      var h2 = document.createElement('h2');
      h2.textContent = 'Status for ' + data.username;
      var p = document.createElement('p');
      p.textContent = data.eventClosed
        ? 'The 3-day launch event has closed. Final results are shown below.'
        : 'The launch event is still open. Final pricing is calculated after December 30, 11:00 AM SLT.';
      headCopy.appendChild(h2);
      headCopy.appendChild(p);
      header.appendChild(headCopy);

      if (hasPending && checkToken) {
        var refreshBtn = document.createElement('button');
        refreshBtn.type = 'button';
        refreshBtn.className = 'btn ghost sm';
        refreshBtn.textContent = 'Refresh status';
        refreshBtn.addEventListener('click', function () { pollCheckStatus(true, refreshBtn); });
        header.appendChild(refreshBtn);
      }

      resultsWrap.appendChild(header);

      if (!data.entries || !data.entries.length) {
        var empty = document.createElement('div');
        empty.className = 'rd-panel soft';
        var ep = document.createElement('p');
        ep.style.margin = '0';
        ep.textContent = 'No Roadster launch entries were found for this avatar yet.';
        var link = document.createElement('a');
        link.href = '../buy/';
        link.className = 'btn primary sm';
        link.style.alignSelf = 'flex-start';
        link.textContent = 'Go to Launch Steps';
        empty.appendChild(ep);
        empty.appendChild(link);
        resultsWrap.appendChild(empty);
        resultsWrap.hidden = false;
        return;
      }

      var list = document.createElement('div');
      list.className = 'rd-status-list';

      data.entries.forEach(function (entry) {
        var card = document.createElement('article');
        card.className = 'rd-status-card';

        var top = document.createElement('div');
        top.className = 'rd-status-top';
        var h3 = document.createElement('h3');
        h3.style.margin = '0';
        h3.textContent = entry.productName || entry.modelName;
        var outcomeSpan = document.createElement('span');
        outcomeSpan.className = 'rd-status-value ' + (
          entry.outcome === 'secured' ? 'ok'
            : entry.outcome === 'not_selected' ? 'warn'
              : ''
        );
        outcomeSpan.textContent = entry.outcomeLabel;
        top.appendChild(h3);
        top.appendChild(outcomeSpan);
        card.appendChild(top);

        var grid = document.createElement('div');
        grid.className = 'rd-status-grid';

        var rows = [
          ['Your max price', fmtL(entry.amount != null ? entry.amount : entry.maxPrice), 'mono'],
          ['Payment status', entry.paymentLabel, entry.paymentStatus === 'paid' ? 'ok' : 'warn'],
          ['Final shared price', entry.clearingPrice != null ? fmtL(entry.clearingPrice) : 'Pending close', entry.clearingPrice != null ? 'mono' : ''],
          ['Refund amount', entry.refundAmount != null ? fmtL(entry.refundAmount) : 'Calculated at close', entry.refundAmount > 0 ? 'mono warn' : 'mono']
        ];

        rows.forEach(function (row) {
          var cell = document.createElement('div');
          var lbl = document.createElement('span');
          lbl.className = 'rd-status-label';
          lbl.textContent = row[0];
          var val = document.createElement('span');
          val.className = 'rd-status-value ' + row[2];
          val.textContent = row[1];
          cell.appendChild(lbl);
          cell.appendChild(val);
          grid.appendChild(cell);
        });

        card.appendChild(grid);

        if (entry.paymentStatus === 'pending') {
          var pendingCallout = document.createElement('div');
          pendingCallout.className = 'rd-action-callout';
          var pLabel = document.createElement('span');
          pLabel.className = 'rd-callout-label';
          pLabel.textContent = 'Action needed';
          var pText = document.createElement('p');
          pText.className = 'rd-callout-text';
          pText.textContent = 'Rez your Delivery / Redelivery Terminal in Second Life and click "Make a Payment" to confirm your L$ hold.';
          pendingCallout.appendChild(pLabel);
          pendingCallout.appendChild(pText);
          card.appendChild(pendingCallout);
        } else if (entry.note) {
          var note = document.createElement('p');
          note.className = 'rd-note';
          note.textContent = entry.note;
          card.appendChild(note);
        }

        list.appendChild(card);
      });

      resultsWrap.appendChild(list);
      resultsWrap.hidden = false;
    }

    var checkPollBusy = false;
    function pollCheckStatus(isManual, btn) {
      if (!checkToken || checkPollBusy) return;
      if (!isManual && Date.now() - checkPollStartedAt > 15 * 60e3) {
        stopCheckPolling();
        return;
      }
      checkPollBusy = true;
      if (isManual && btn) {
        btn.disabled = true;
        btn.textContent = 'Checking...';
      }
      apiPost('/api/commerce/status/check', {
        verificationToken: checkToken,
        group: 'roadster'
      }).then(function (data) {
        var entries = Array.isArray(data.entries) ? data.entries : [];
        var nextPaid = entries.filter(function (e) { return e.paymentStatus === 'paid'; }).length;
        var nextPending = entries.some(function (e) { return e.paymentStatus === 'pending'; });
        renderResults(data);
        if (nextPaid > lastPaidCount) {
          showToast('Kiosk payment confirmed');
        } else if (isManual && nextPending) {
          showToast('Still waiting for kiosk payment');
        }
        lastPaidCount = nextPaid;
        if (!nextPending) {
          stopCheckPolling();
        }
      }).catch(function (err) {
        if (err && err.status === 401) stopCheckPolling();
      }).finally(function () {
        checkPollBusy = false;
        if (isManual && btn && btn.isConnected) {
          btn.disabled = false;
          btn.textContent = 'Refresh status';
        }
      });
    }

    submitBtn.addEventListener('click', function () {
      var username = normalizeAvatarInput(avatarInput.value);
      var code = String(codeInput.value || '').trim();
      msgEl.hidden = true;
      if (!/^\d{6}$/.test(code)) {
        msgEl.textContent = 'Enter the 6-digit code sent to your avatar in Second Life.';
        msgEl.className = 'rd-error';
        msgEl.hidden = false;
        return;
      }
      stopCheckPolling();
      submitBtn.disabled = true;
      submitBtn.textContent = 'Checking...';
      apiPost('/api/otp/verify', {
        username: username,
        code: code
      }).then(function (verifyData) {
        checkToken = verifyData.verificationToken;
        return apiPost('/api/commerce/status/check', {
          verificationToken: checkToken,
          group: 'roadster'
        });
      }).then(function (data) {
        submitBtn.textContent = 'Check status';
        submitBtn.disabled = false;
        msgEl.hidden = true;
        renderResults(data);
        var entries = Array.isArray(data.entries) ? data.entries : [];
        lastPaidCount = entries.filter(function (e) { return e.paymentStatus === 'paid'; }).length;
        var hasPending = entries.some(function (e) {
          return e.paymentStatus === 'pending';
        });
        if (hasPending && checkToken) {
          checkPollStartedAt = Date.now();
          checkPollTimer = setInterval(function () { pollCheckStatus(false); }, 6000);
        }
      }).catch(function (err) {
        submitBtn.textContent = 'Check status';
        submitBtn.disabled = false;
        msgEl.textContent = err.message;
        msgEl.className = 'rd-error';
        msgEl.hidden = false;
      });
    });
  }

  initCountdowns();
  initPriceExplainer();
  initBuyPage();
  initCheckPage();
})();
