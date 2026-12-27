// src/models/user.js

export const MIN_LOGIN_LENGTH = 3
export const MAX_LOGIN_LENGTH = 32
// Починається з латинської літери; розділювачі . _ - лише поодинці й не в кінці
export const LOGIN_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9]|[._-](?=[a-zA-Z0-9]))*$/

export const MIN_PASSWORD_LENGTH = 8
export const MAX_PASSWORD_LENGTH = 15

// Зарезервовані логіни: їх не можна призначити новому чи іншому користувачу,
// а власник такого логіна (системний адміністратор) не може його змінити
export const RESERVED_LOGINS = Object.freeze(['admin'])

export const MAX_NAME_LENGTH = 50
export const MAX_EMAIL_LENGTH = 255
// Літери будь-якої абетки, апостроф, дефіс і пробіл між словами
export const PERSON_NAME_PATTERN = /^\p{L}[\p{L}'’ -]*$/u

export function isReservedLogin(login) {
    return RESERVED_LOGINS.includes(String(login || '').trim().toLowerCase());
}

/** Перевірка формату логіна. Повертає текст помилки або null. */
export function validateLoginFormat(login) {
    const v = String(login || '').trim();
    if (!v) return 'Введіть логін';
    if (v.length < MIN_LOGIN_LENGTH || v.length > MAX_LOGIN_LENGTH) {
        return `Логін має містити від ${MIN_LOGIN_LENGTH} до ${MAX_LOGIN_LENGTH} символів`;
    }
    if (!/^[a-zA-Z0-9._-]+$/.test(v)) return 'Логін: лише латиниця, цифри та . _ -';
    if (!/^[a-zA-Z]/.test(v)) return 'Логін має починатися з латинської літери';
    if (!LOGIN_PATTERN.test(v)) return 'Розділювачі . _ - не можуть стояти поспіль чи в кінці логіна';
    return null;
}

/** Перевірка надійності пароля. Повертає текст помилки або null. */
export function validatePasswordStrength(password, login = '') {
    const v = String(password || '');
    if (v.length < MIN_PASSWORD_LENGTH) return `Пароль має містити щонайменше ${MIN_PASSWORD_LENGTH} символів`;
    if (v.length > MAX_PASSWORD_LENGTH) return `Пароль не може перевищувати ${MAX_PASSWORD_LENGTH} символів`;
    if (/\s/.test(v)) return 'Пароль не може містити пробілів';
    if (!/\p{L}/u.test(v)) return 'Пароль має містити хоча б одну літеру';
    if (!/\d/.test(v)) return 'Пароль має містити хоча б одну цифру';
    if (login && v.toLowerCase() === String(login).trim().toLowerCase()) return 'Пароль не може збігатися з логіном';
    return null;
}

function validatePersonName(value, label) {
    const v = String(value || '').trim();
    if (v.length < 2) return `${label} має містити щонайменше 2 символи`;
    if (v.length > MAX_NAME_LENGTH) return `${label} не може перевищувати ${MAX_NAME_LENGTH} символів`;
    if (!PERSON_NAME_PATTERN.test(v)) return `${label}: лише літери, апостроф, дефіс і пробіл`;
    return null;
}

export class User {
    constructor(id, login, firstName, lastName, role, email = '', password = '') {
        this.id = id;
        this.login = login;
        this.firstName = firstName;
        this.lastName = lastName;
        this.role = role;
        this.email = email;
        this.password = password; // лише для запитів на створення/зміну, з API не повертається
    }

    get name() {
        return `${this.firstName || ''} ${this.lastName || ''}`.trim();
    }

    /**
     * @param {Object} options
     * @param {boolean} [options.requirePassword=true] false — режим редагування: порожній пароль означає «не змінювати»
     * @param {string|null} [options.originalLogin=null] поточний логін запису, що редагується (null — створення)
     */
    validate({ requirePassword = true, originalLogin = null } = {}) {
        const errors = {};
        const login = String(this.login || '').trim();

        if (originalLogin !== null && isReservedLogin(originalLogin)) {
            // Логін системного адміністратора незмінний
            if (login !== originalLogin) errors.login = `Логін «${originalLogin}» змінювати не можна`;
        } else if (isReservedLogin(login)) {
            errors.login = `Логін «${login}» зарезервований системою`;
        } else {
            const loginError = validateLoginFormat(login);
            if (loginError) errors.login = loginError;
        }

        const firstNameError = validatePersonName(this.firstName, "Ім'я");
        if (firstNameError) errors.firstName = firstNameError;

        const lastNameError = validatePersonName(this.lastName, 'Прізвище');
        if (lastNameError) errors.lastName = lastNameError;

        const password = String(this.password || '');
        if (requirePassword || password.length > 0) {
            const passwordError = validatePasswordStrength(password, login);
            if (passwordError) errors.password = passwordError;
        }

        const email = String(this.email || '').trim();
        if (!email) {
            errors.email = 'Введіть email';
        } else if (email.length > MAX_EMAIL_LENGTH) {
            errors.email = `Email не може перевищувати ${MAX_EMAIL_LENGTH} символів`;
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            errors.email = 'Некоректний формат email';
        }

        return {
            isValid: Object.keys(errors).length === 0,
            errors
        };
    }
}
