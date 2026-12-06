export const PASSWORD_MIN_LENGTH = 6;
export const PASSWORD_MAX_LENGTH = 6;
export const PASSWORD_INPUT_MAX_LENGTH = 128;

export const isValidPassword = (password: string): boolean =>
    password.length === PASSWORD_MIN_LENGTH;

export const PASSWORD_LENGTH_MESSAGE = 'Password must be exactly 6 characters.';
