import type { Language } from "./language";

const en = {
  account: "Account",
  google: "Continue with Google",
  email: "Email address",
  password: "Password",
  signIn: "Sign in",
  signUp: "Create an account",
  signOut: "Sign out",
  close: "Close",
  signUpTab: "Sign up",
  welcomeBack: "Welcome back",
  signInIntro: "Sign in to your Phase account.",
  signUpIntro: "Create a free Phase account.",
  orEmail: "or use email",
  allRequired: "All fields are required.",
  loading: "Checking your session…",
  signedIn: "You’re signed in.",
  checkEmail: "Check your inbox for a confirmation link. Open it in the same browser to finish signing up.",
  // Shown with checkEmail after every sign-up that needs confirmation: Supabase sends nothing for an
  // email that already has an account, and the same message for both keeps accounts private (#63).
  alreadyHaveAccount:
    "No email after a few minutes? You may already have an account: sign in with your password, or with Google if you used it before.",
  signInInstead: "Sign in with this email",
  signInFailed: "Couldn’t sign in. Check your email and password.",
  // Signing in to an email account whose confirmation link hasn't been opened yet (#189).
  emailNotConfirmed: "Please confirm your email first: open the link we sent you.",
  resendConfirmation: "Send the email again",
  // The same whether or not the email has an unconfirmed account, so it reveals neither.
  confirmationResent:
    "If this email is waiting to be confirmed, we’ve sent the link again. It can take a few minutes, so check your spam folder too.",
  resendFailed: "Couldn’t send the email again. Please wait a minute and try again.",
  signUpFailed: "Couldn’t create an account. Check your email and try a stronger password.",
  googleFailed: "Couldn’t start Google sign-in. Please try again.",
  signOutFailed: "Couldn’t sign out. Please try again.",
  callbackFailed:
    "Couldn’t finish signing in. The link may have expired or been opened in another browser. Please try again.",
  forgotPassword: "Forgot password?",
  resetPassword: "Reset your password",
  resetIntro: "Enter the email address you use to sign in to Phase.",
  sendResetLink: "Send reset link",
  backToSignIn: "Back to sign in",
  resetEmail: "If an account exists for that email, you’ll receive a reset link. Open it in this same browser.",
  resetRequestFailed: "Couldn’t request a reset link. Please try again.",
  invalidResetLink:
    "This reset link can’t be used. It may have expired, already been used, or been opened in another browser. Request a new link to try again.",
  requestAnotherLink: "Request a new link",
  newPassword: "New password",
  confirmPassword: "Confirm new password",
  savePassword: "Save new password",
  passwordsMismatch: "The passwords don’t match.",
  passwordRejected: "Try a stronger password you haven’t used for this account before.",
  passwordUpdateFailed: "Couldn’t save your new password. Please try again.",
  passwordUpdated: "Your password was updated. You can now sign in with your new password.",
};

export const authCopy: Record<Language, typeof en> = {
  en,
  es: {
    account: "Cuenta",
    google: "Continuar con Google",
    email: "Correo electrónico",
    password: "Contraseña",
    signIn: "Iniciar sesión",
    signUp: "Crear una cuenta",
    signOut: "Cerrar sesión",
    close: "Cerrar",
    signUpTab: "Regístrate",
    welcomeBack: "Qué bueno verte de nuevo",
    signInIntro: "Inicia sesión en tu cuenta de Phase.",
    signUpIntro: "Crea una cuenta gratuita en Phase.",
    orEmail: "o usa tu correo electrónico",
    allRequired: "Todos los campos son obligatorios.",
    loading: "Comprobando tu sesión…",
    signedIn: "Has iniciado sesión.",
    checkEmail:
      "Busca el enlace de confirmación en tu correo. Ábrelo en el mismo navegador para terminar de crear tu cuenta.",
    alreadyHaveAccount:
      "¿No te ha llegado el correo en unos minutos? Puede que ya tengas una cuenta: inicia sesión con tu contraseña, o con Google si lo has usado antes.",
    signInInstead: "Iniciar sesión con este correo",
    signInFailed: "No hemos podido iniciar sesión. Revisa tu correo y contraseña.",
    emailNotConfirmed: "Primero confirma tu correo: abre el enlace que te hemos enviado.",
    resendConfirmation: "Enviar el correo de nuevo",
    confirmationResent:
      "Si este correo está pendiente de confirmar, te hemos enviado el enlace de nuevo. Puede tardar unos minutos, así que revisa también la carpeta de spam.",
    resendFailed: "No hemos podido enviar el correo de nuevo. Espera un minuto e inténtalo otra vez.",
    signUpFailed: "No hemos podido crear tu cuenta. Revisa tu correo e inténtalo con una contraseña más segura.",
    googleFailed: "No hemos podido iniciar sesión con Google. Inténtalo de nuevo.",
    signOutFailed: "No hemos podido cerrar sesión. Inténtalo de nuevo.",
    callbackFailed:
      "No hemos podido completar el inicio de sesión. El enlace puede haber caducado o haberse abierto en otro navegador. Inténtalo de nuevo.",
    forgotPassword: "¿Has olvidado tu contraseña?",
    resetPassword: "Restablece tu contraseña",
    resetIntro: "Escribe el correo electrónico que usas para iniciar sesión en Phase.",
    sendResetLink: "Enviar enlace",
    backToSignIn: "Volver al inicio de sesión",
    resetEmail:
      "Si existe una cuenta con ese correo, recibirás un enlace para restablecer tu contraseña. Ábrelo en este mismo navegador.",
    resetRequestFailed: "No hemos podido solicitar el enlace. Inténtalo de nuevo.",
    invalidResetLink:
      "No se puede usar este enlace. Puede haber caducado, haberse usado ya o haberse abierto en otro navegador. Solicita un enlace nuevo para volver a intentar.",
    requestAnotherLink: "Solicitar un enlace nuevo",
    newPassword: "Nueva contraseña",
    confirmPassword: "Confirma la nueva contraseña",
    savePassword: "Guardar la nueva contraseña",
    passwordsMismatch: "Las contraseñas no coinciden.",
    passwordRejected: "Prueba con una contraseña más segura que no hayas usado antes en esta cuenta.",
    passwordUpdateFailed: "No hemos podido guardar tu nueva contraseña. Inténtalo de nuevo.",
    passwordUpdated: "Se ha actualizado tu contraseña. Ya puedes iniciar sesión con tu nueva contraseña.",
  },
};
