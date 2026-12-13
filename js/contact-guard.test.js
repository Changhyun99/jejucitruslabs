/* node js/contact-guard.test.js */
var fs = require('fs');
var path = require('path');
var vm = require('vm');

var context = {
    console: console,
    Date: Date,
    Number: Number,
    String: String,
    Math: Math,
    parseInt: parseInt,
    encodeURIComponent: encodeURIComponent,
    setTimeout: setTimeout,
    clearTimeout: clearTimeout,
    requestAnimationFrame: function () {},
    addEventListener: function () {},
    performance: { now: function () { return 0; } },
    navigator: { webdriver: false, languages: ['ko-KR', 'ko'] }
};
context.window = context;
context.document = {
    documentElement: { lang: 'ko' },
    head: { appendChild: function () {} },
    getElementById: function () { return null; },
    querySelector: function () { return null; },
    querySelectorAll: function () { return []; },
    addEventListener: function () {},
    createElement: function () { return {}; }
};
function IntersectionObserver() {}
IntersectionObserver.prototype.observe = function () {};
IntersectionObserver.prototype.unobserve = function () {};
context.IntersectionObserver = IntersectionObserver;

vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'main.js'), 'utf8'), context, { filename: 'main.js' });

var failed = 0;
function assert(cond, msg) {
    if (!cond) {
        failed += 1;
        console.error('FAIL: ' + msg);
    }
}

var valid = [
    '010-1234-5678',
    '01012345678',
    '010 1234 5678',
    '010.1234.5678',
    '(010)1234-5678',
    '011-123-4567',
    '01112345678',
    '016-123-4567',
    '017-1234-5678',
    '018-123-4567',
    '019-1234-5678',
    '02-123-4567',
    '02-1234-5678',
    '0212345678',
    '064-803-0158',
    '0648030158',
    '031-123-4567',
    '031-1234-5678',
    '070-1234-5678',
    '080-123-4567',
    '0507-1234-5678',
    '1588-1234',
    '1899-1234',
    '+82-10-1234-5678',
    '+82 10 1234 5678',
    '+82-64-803-0158',
    '82-10-1234-5678',
    '+82-2-123-4567'
];
valid.forEach(function (n) {
    assert(context.isValidKoreanPhone(n) === true, 'expected valid: ' + n);
});

var invalid = [
    '',
    '   ',
    '1234567890',
    '5551234567',
    '555-123-4567',
    '010-123-456',
    '010-12345-6789',
    '013-1234-5678',
    'hello',
    '010-abcd-5678',
    '+82-10-123',
    '0000000000'
];
invalid.forEach(function (n) {
    assert(context.isValidKoreanPhone(n) === false, 'expected invalid: ' + JSON.stringify(n));
});

assert(context.isAcceptableContactPhone('', 'ko') === true, 'empty phone is optional');
assert(context.isAcceptableContactPhone('   ', 'ko') === true, 'blank phone is optional');
assert(context.isAcceptableContactPhone('010-1234-5678', 'ko') === true, 'korean mobile accepted');
assert(context.isAcceptableContactPhone('1234567890', 'ko') === false, 'spam 10-digit rejected');
assert(context.isAcceptableContactPhone('+1 202 555 0123', 'ko') === true, 'foreign + number allowed on korean page');
assert(context.isAcceptableContactPhone('+82 10 12', 'ko') === false, 'short +82 rejected');
assert(context.isAcceptableContactPhone('5551234567', 'en') === true, 'english page does not force korean format');

function makeForm(opts) {
    opts = opts || {};
    var website = { value: opts.website || '', disabled: false };
    var phone = {
        value: opts.phone == null ? '' : opts.phone,
        setAttribute: function (name, value) { this[name] = value; },
        removeAttribute: function (name) { delete this[name]; },
        focus: function () { this.focused = true; }
    };
    var responseFields = opts.responseFields ? opts.responseFields.slice() : [];
    var slot = opts.noSlot ? null : {
        hasAttribute: function (name) {
            return name === 'data-widget-id' && opts.widgetReady !== false;
        },
        getAttribute: function () { return '0'; }
    };
    var appended = [];
    return {
        website: website,
        phone: phone,
        appended: appended,
        resetCount: 0,
        reset: function () {
            this.resetCount += 1;
            website.value = '';
            phone.value = '';
        },
        querySelector: function (sel) {
            if (sel === 'input[name="website"]') return website;
            if (sel === '[name="phone"]') return phone;
            if (sel === '.js-recaptcha') return slot;
            return null;
        },
        querySelectorAll: function (sel) {
            if (sel === '[name="g-recaptcha-response"]') return responseFields;
            return [];
        },
        appendChild: function (el) {
            appended.push(el);
            responseFields.push(el);
        }
    };
}

context.inquiryReadyAt = 0;
context.grecaptcha = {
    token: 'test-token',
    resetCalled: 0,
    getResponse: function () { return context.grecaptcha.token; },
    reset: function () { context.grecaptcha.resetCalled += 1; }
};

var ok = context.reviewInquiryForm(makeForm({ phone: '010-1234-5678' }));
assert(ok.ok === true, 'valid korean phone can submit');
var okForm = makeForm({ phone: '064-803-0158' });
var ok2 = context.reviewInquiryForm(okForm);
assert(ok2.ok === true, 'jeju landline can submit');
assert(okForm.website.disabled === true, 'empty honeypot is disabled before send');
assert(okForm.appended.length === 1, 'g-recaptcha-response field is added');
assert(okForm.appended[0].name === 'g-recaptcha-response', 'captcha field name');
assert(okForm.appended[0].value === 'test-token', 'captcha token is copied onto the form');

var existing = [{ name: 'g-recaptcha-response', value: '' }];
var withField = makeForm({ phone: '01012345678', responseFields: existing });
context.reviewInquiryForm(withField);
assert(existing[0].value === 'test-token', 'existing captcha textarea is filled');
assert(withField.appended.length === 0, 'does not duplicate captcha field');

var spam = context.reviewInquiryForm(makeForm({ phone: '1234567890' }));
assert(spam.ok === false && spam.invalidPhone === true, 'spam phone blocked');
assert(spam.message.indexOf('연락처') !== -1, 'korean phone error');

var fast = makeForm({ phone: '010-1234-5678' });
context.inquiryReadyAt = Date.now();
var tooFast = context.reviewInquiryForm(fast);
assert(tooFast.ok === false && tooFast.message.indexOf('몇 초') !== -1, 'too-fast submit blocked');
context.inquiryReadyAt = 0;

var honey = makeForm({ website: 'http://spam.example', phone: '010-1234-5678' });
var honeyResult = context.reviewInquiryForm(honey);
assert(honeyResult.silent === true && honeyResult.ok === false, 'honeypot is silent');
var status = { textContent: '', className: '', setAttribute: function () {} };
var allowSend = context.beginInquirySubmit(honey, status, '문의가 성공적으로 전송되었습니다. 빠른 시일 내에 답변 드리겠습니다!');
assert(allowSend === false, 'honeypot does not send');
assert(status.className.indexOf('success') !== -1, 'honeypot looks like success');
assert(honey.resetCount === 1, 'honeypot resets the form');

context.grecaptcha.token = '';
var noCheck = context.reviewInquiryForm(makeForm({ phone: '' }));
assert(noCheck.ok === false && noCheck.message.indexOf('로봇이 아닙니다') !== -1, 'unchecked captcha blocked');
context.grecaptcha.token = 'test-token';

var savedCaptcha = context.grecaptcha;
context.grecaptcha = undefined;
var notReady = context.reviewInquiryForm(makeForm({ phone: '010-1234-5678' }));
assert(notReady.ok === false && notReady.message.indexOf('보안 확인') !== -1, 'captcha still loading');
context.grecaptcha = savedCaptcha;

var savedKey = context.RECAPTCHA_SITE_KEY;
context.RECAPTCHA_SITE_KEY = '';
var skipped = context.reviewInquiryForm(makeForm({ phone: '010-1234-5678', noSlot: true }));
assert(skipped.ok === true, 'empty site key skips captcha');
context.RECAPTCHA_SITE_KEY = savedKey;

context.document.documentElement.lang = 'en';
var foreign = context.reviewInquiryForm(makeForm({ phone: '5551234567' }));
assert(foreign.ok === true, 'english page accepts a non-korean phone');
context.document.documentElement.lang = 'ko';

var emptyPhone = context.reviewInquiryForm(makeForm({ phone: '' }));
assert(emptyPhone.ok === true, 'korean page allows a blank phone');

if (failed) {
    console.error(failed + ' assertion(s) failed');
    process.exit(1);
}
console.log('contact-guard tests passed');
