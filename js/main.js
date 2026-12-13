/* ============================================
   JEJULABS - 제주시트러스랩스 메인 스크립트
   ============================================ */

// ===== EmailJS 초기화 =====
// ★★★ 아래 3개 값을 본인의 EmailJS 계정 정보로 교체하세요 ★★★
var EMAILJS_PUBLIC_KEY = '9steJcJ9cyX1IeWlV';
var EMAILJS_SERVICE_ID = 'service_ssl93lf';
var EMAILJS_TEMPLATE_ID = 'template_dseilj5';

// ★★★ reCAPTCHA v2 체크박스 사이트 키 (공개 키) ★★★
// 이 값만 바꾸면 됩니다. 빈 문자열이면 CAPTCHA를 건너뛰고 폼은 그대로 전송됩니다.
// 시크릿 키는 코드에 넣지 마세요. EmailJS 템플릿 설정(Settings → Enable reCAPTCHA V2)에만 입력합니다.
var RECAPTCHA_SITE_KEY = '6LcB-kYuAAAAAPEjGhKXMlGTXD16bmND3q4mZfjJ';

// 페이지를 연 뒤 이 시간(ms)이 지나기 전에는 전송하지 않습니다. 즉시 제출하는 봇을 거릅니다.
var MIN_FILL_MS = 4000;
var inquiryReadyAt = Date.now();

var INQUIRY_COPY = {
    ko: {
        phone: '연락처 형식이 올바르지 않습니다. 010-1234-5678 또는 064-803-0158처럼 입력해 주세요.',
        tooFast: '확인을 위해 몇 초만 기다렸다가 다시 보내 주세요.',
        captcha: '스팸 방지를 위해 ‘로봇이 아닙니다’ 확인을 완료해 주세요.',
        captchaWait: '보안 확인을 불러오는 중입니다. 잠시 후 다시 시도하거나 contact@jejulabs.com 으로 보내 주세요.',
        success: '문의가 성공적으로 전송되었습니다. 빠른 시일 내에 답변 드리겠습니다!',
        fail: '전송에 실패했습니다. 이메일로 직접 문의해주세요.',
        sending: '<i class="fas fa-spinner fa-spin"></i>&nbsp; 전송 중...'
    },
    en: {
        phone: 'Please enter a valid phone number.',
        tooFast: 'Please wait a few seconds and try again.',
        captcha: 'Please complete the “I’m not a robot” check before sending.',
        captchaWait: 'The security check is still loading. Please try again in a moment, or email contact@jejulabs.com.',
        success: 'Your inquiry has been sent. We will get back to you shortly!',
        fail: 'Failed to send. Please email us directly.',
        sending: '<i class="fas fa-spinner fa-spin"></i>&nbsp; Sending...'
    },
    zh: {
        phone: '请输入正确的电话号码。',
        tooFast: '请稍等几秒后再发送。',
        captcha: '发送前请完成“我不是机器人”验证。',
        captchaWait: '安全验证正在加载，请稍后再试，或发送邮件至 contact@jejulabs.com。',
        success: '咨询已成功发送，我们会尽快回复您！',
        fail: '发送失败，请直接通过邮件联系我们。',
        sending: '<i class="fas fa-spinner fa-spin"></i>&nbsp; 发送中...'
    }
};

if (typeof emailjs !== 'undefined') {
    emailjs.init({
        publicKey: EMAILJS_PUBLIC_KEY,
        // 헤드리스 브라우저(자동화 봇)의 전송을 SDK가 거절합니다. 일반 브라우저는 영향 없습니다.
        blockHeadless: true
    });
}


function pageLang() {
    var lang = 'ko';
    if (document.documentElement && document.documentElement.lang) {
        lang = String(document.documentElement.lang).toLowerCase();
    }
    if (lang.indexOf('zh') === 0) return 'zh';
    if (lang.indexOf('en') === 0) return 'en';
    return 'ko';
}

function inquiryCopy() {
    return INQUIRY_COPY[pageLang()] || INQUIRY_COPY.ko;
}

function setStatus(status, message, kind) {
    if (!status) return;
    status.textContent = message || '';
    status.className = 'form-status' + (kind ? ' ' + kind : '');
    status.setAttribute('aria-live', 'polite');
}

// 한국 전화번호. 하이픈·공백·괄호·점은 무시합니다. +82 / 82 국가번호도 받습니다.
// 빈 값은 여기서 false 입니다. 선택 입력인 빈 칸 허용은 isAcceptableContactPhone 에서 처리합니다.
function isValidKoreanPhone(input) {
    var raw = String(input == null ? '' : input).trim();
    if (!raw) return false;
    if (/[A-Za-z\u3131-\uD79D]/.test(raw)) return false;

    var compact = raw.replace(/[\s.\-()]/g, '');
    if (compact.charAt(0) === '+') compact = compact.slice(1);
    if (!/^\d+$/.test(compact)) return false;

    // 821012345678 / 82010... → 국내 표기
    if (compact.indexOf('82') === 0 && compact.charAt(2) !== '0') {
        compact = '0' + compact.slice(2);
    } else if (compact.indexOf('82') === 0 && compact.charAt(2) === '0') {
        compact = compact.slice(2);
    }

    // 휴대폰 010은 11자리. 011/016/017/018/019는 10자리 또는 11자리.
    if (/^010\d{8}$/.test(compact)) return true;
    if (/^01[16789]\d{7,8}$/.test(compact)) return true;
    // 서울 02: 9자리 또는 10자리
    if (/^02\d{7,8}$/.test(compact)) return true;
    // 지역번호, 070 인터넷전화, 080
    if (/^0(?:3[1-3]|4[1-4]|5[1-5]|6[1-4]|70|80)\d{7,8}$/.test(compact)) return true;
    // 050 안심번호 (050X-XXXX-XXXX)
    if (/^050\d{8,9}$/.test(compact)) return true;
    // 1588, 1577, 1899 같은 대표번호 8자리
    if (/^1(?:5|6|8)\d{6}$/.test(compact)) return true;
    return false;
}

// 한국 페이지: 비어 있으면 통과(선택 항목). 한국 번호 또는 +로 시작하는 국제번호만 허용.
// 스팸에 보이던 "010이 아닌 10자리 숫자"는 거절합니다.
// 영어/중국어 페이지는 해외 바이어 번호가 많아 형식을 강제하지 않습니다.
function isAcceptableContactPhone(input, lang) {
    var raw = String(input == null ? '' : input).trim();
    if (!raw) return true;
    if (lang !== 'ko') return true;
    if (isValidKoreanPhone(raw)) return true;

    var compact = raw.replace(/[\s.\-()]/g, '');
    if (compact.charAt(0) !== '+') return false;
    var digits = compact.slice(1);
    if (!/^\d+$/.test(digits)) return false;
    if (digits.indexOf('82') === 0) return false;
    return digits.length >= 8 && digits.length <= 15;
}

function captchaWidgetId(form) {
    var slot = form.querySelector('.js-recaptcha');
    if (!slot || !slot.hasAttribute('data-widget-id')) return null;
    var id = slot.getAttribute('data-widget-id');
    if (id === null || id === '') return null;
    return Number(id);
}

function syncCaptchaField(form, token) {
    var fields = form.querySelectorAll('[name="g-recaptcha-response"]');
    if (fields.length) {
        for (var i = 0; i < fields.length; i++) fields[i].value = token;
        return;
    }
    var input = document.createElement('input');
    input.type = 'hidden';
    input.name = 'g-recaptcha-response';
    input.value = token;
    form.appendChild(input);
}

// 전송 전에 호출. { ok:true } 이면 보내도 됩니다.
// silent:true 이면 성공한 것처럼 보여주고 메일은 보내지 않습니다 (허니팟).
function reviewInquiryForm(form) {
    var copy = inquiryCopy();
    var hp = form.querySelector('input[name="website"]');
    if (hp && String(hp.value || '').trim()) {
        return { ok: false, silent: true };
    }

    var phone = form.querySelector('[name="phone"]');
    if (pageLang() === 'ko' && phone && !isAcceptableContactPhone(phone.value, 'ko')) {
        return { ok: false, message: copy.phone, invalidPhone: true };
    }

    if (Date.now() - inquiryReadyAt < MIN_FILL_MS) {
        return { ok: false, message: copy.tooFast };
    }

    if (RECAPTCHA_SITE_KEY) {
        var widgetId = captchaWidgetId(form);
        if (typeof grecaptcha === 'undefined' || typeof grecaptcha.getResponse !== 'function' || widgetId === null) {
            return { ok: false, message: copy.captchaWait };
        }
        var token = grecaptcha.getResponse(widgetId);
        if (!token) return { ok: false, message: copy.captcha };
        syncCaptchaField(form, token);
    }

    // 비어 있는 허니팟은 메일 내용에 넣지 않습니다.
    if (hp) hp.disabled = true;
    return { ok: true };
}

function resetInquiryCaptcha(form) {
    if (!RECAPTCHA_SITE_KEY || typeof grecaptcha === 'undefined' || typeof grecaptcha.reset !== 'function') return;
    var widgetId = captchaWidgetId(form);
    if (widgetId === null) return;
    grecaptcha.reset(widgetId);
}

function finishInquirySubmit(form) {
    var hp = form.querySelector('input[name="website"]');
    if (hp) hp.disabled = false;
    resetInquiryCaptcha(form);
}

// false면 전송을 멈추세요. 허니팟은 successText로 성공처럼 보여 줍니다.
function beginInquirySubmit(form, status, successText) {
    var gate = reviewInquiryForm(form);
    if (gate.silent) {
        setStatus(status, successText, 'success');
        form.reset();
        resetInquiryCaptcha(form);
        return false;
    }
    if (!gate.ok) {
        setStatus(status, gate.message, 'error');
        if (gate.invalidPhone) {
            var phone = form.querySelector('[name="phone"]');
            if (phone) {
                phone.setAttribute('aria-invalid', 'true');
                if (typeof phone.focus === 'function') phone.focus();
            }
        }
        return false;
    }
    var phoneOk = form.querySelector('[name="phone"]');
    if (phoneOk) phoneOk.removeAttribute('aria-invalid');
    return true;
}

function jclRecaptchaOnload() {
    if (!RECAPTCHA_SITE_KEY || typeof grecaptcha === 'undefined') return;
    var slots = document.querySelectorAll('.js-recaptcha');
    for (var i = 0; i < slots.length; i++) {
        var el = slots[i];
        if (el.getAttribute('data-widget-id')) continue;
        var id = grecaptcha.render(el, {
            sitekey: RECAPTCHA_SITE_KEY,
            theme: 'light'
        });
        el.setAttribute('data-widget-id', String(id));
    }
}

function mountInquiryCaptcha() {
    var slots = document.querySelectorAll('.js-recaptcha');
    if (!RECAPTCHA_SITE_KEY) {
        for (var i = 0; i < slots.length; i++) {
            if (slots[i].parentNode) slots[i].parentNode.removeChild(slots[i]);
        }
        return;
    }
    if (!slots.length || !document.head) return;
    var hl = pageLang() === 'zh' ? 'zh-CN' : pageLang();
    var script = document.createElement('script');
    script.src = 'https://www.google.com/recaptcha/api.js?onload=jclRecaptchaOnload&render=explicit&hl=' + encodeURIComponent(hl);
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
}


// ===== 이메일 전송 =====
function sendEmail(e) {
    e.preventDefault();

    var form = document.getElementById('contactForm');
    var btn = document.getElementById('submitBtn');
    var status = document.getElementById('formStatus');
    if (!form || !btn || !status) return;

    var copy = inquiryCopy();
    if (!btn.getAttribute('data-idle-html')) {
        btn.setAttribute('data-idle-html', btn.innerHTML);
    }
    var idleHtml = btn.getAttribute('data-idle-html');

    if (!beginInquirySubmit(form, status, copy.success)) return;

    btn.disabled = true;
    btn.innerHTML = copy.sending;
    setStatus(status, '', '');

    var sent;
    try {
        sent = emailjs.sendForm(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, form);
    } catch (error) {
        finishInquirySubmit(form);
        btn.disabled = false;
        btn.innerHTML = idleHtml;
        setStatus(status, copy.fail, 'error');
        console.error('EmailJS Error:', error);
        return;
    }

    sent.then(function () {
        setStatus(status, copy.success, 'success');
        form.reset();
    }).catch(function (error) {
        setStatus(status, copy.fail, 'error');
        console.error('EmailJS Error:', error);
    }).finally(function () {
        finishInquirySubmit(form);
        btn.disabled = false;
        btn.innerHTML = idleHtml;
    });
}


// ===== 네비게이션 스크롤 효과 =====
window.addEventListener('scroll', function () {
    var navbar = document.getElementById('navbar');
    if (!navbar) return;
    navbar.classList.toggle('scrolled', window.scrollY > 50);
});


// ===== 모바일 메뉴 토글 =====
function toggleMenu() {
    document.getElementById('navLinks').classList.toggle('active');
}

// 메뉴 링크 클릭 시 닫기
document.querySelectorAll('.nav-links a').forEach(function (link) {
    link.addEventListener('click', function () {
        document.getElementById('navLinks').classList.remove('active');
    });
});


// ===== 스크롤 페이드인 애니메이션 =====
var fadeObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
        if (entry.isIntersecting) {
            entry.target.classList.add('visible');
        }
    });
}, { threshold: 0.1 });

document.querySelectorAll('.fade-in').forEach(function (el) {
    fadeObserver.observe(el);
});


// ===== 숫자 카운터 애니메이션 =====
function animateCounters() {
    document.querySelectorAll('.stat-number').forEach(function (counter) {
        var target = parseInt(counter.getAttribute('data-target'), 10);
        var duration = 2000;
        var start = performance.now();

        function update(now) {
            var elapsed = now - start;
            var progress = Math.min(elapsed / duration, 1);
            // easeOutCubic
            var eased = 1 - Math.pow(1 - progress, 3);
            var current = Math.floor(eased * target);
            counter.textContent = current.toLocaleString();
            if (progress < 1) {
                requestAnimationFrame(update);
            }
        }

        requestAnimationFrame(update);
    });
}

var statsObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
        if (entry.isIntersecting) {
            animateCounters();
            statsObserver.unobserve(entry.target);
        }
    });
}, { threshold: 0.3 });

var statsSection = document.querySelector('.stats');
if (statsSection) {
    statsObserver.observe(statsSection);
}

mountInquiryCaptcha();
