export type RoleName =
  | 'SUPER_USUARIO'
  | 'ADMINISTRADOR'
  | 'ORGANIZADOR'
  | 'ARBITRO'
  | 'SOPORTE'
  | 'PARTICIPANTE'
  | string;

export interface ProblemErrorItem {
  campo: string;
  codigo: string;
  mensaje: string;
}

export interface ProblemDetail {
  status: number;
  detail?: string;
  codigo: string;
  errores?: ProblemErrorItem[];
  /** Solo en RIFA_INCOMPLETA y TORNEO_INCOMPLETO: lo que le falta para publicarse. */
  faltantes?: string[];
  /** Solo en RIFA_INCOMPLETA y TORNEO_INCOMPLETO: cuánto suman hoy los premios. */
  sumaPremios?: number;
  /** Solo en DEMASIADOS_INTENTOS: cuánto falta para poder volver a intentar. */
  reintentarEnSegundos?: number;
  /** Solo en CHECKIN_FUERA_DE_VENTANA: cuándo abre y cuándo cierra la ventana, sin la tolerancia. */
  abreEn?: string;
  cierraEn?: string;
  /** Solo en JUGADOR_YA_INSCRIPTO: el que ya figura en otra inscripción del torneo (puede ser el capitán). */
  jugador?: { id: number; username: string; nombres: string; apellidos: string };
  /** Solo en NOMINA_PENDIENTE: los de la nómina que todavía no aceptaron la invitación del capitán. */
  pendientes?: { id: number; username: string; nombres: string; apellidos: string }[];
  /** Solo en SALDO_INSUFICIENTE: lo que hay que cargar para pagar el total (HU-603). */
  faltante?: number;
  /** Solo en SEMILLA_NO_DISPONIBLE: cuándo sale la ronda de drand del sorteo de grupos. */
  disponibleEn?: string;
}

export interface PersonaInfo {
  nombres?: string;
  apellidos?: string;
  tipoDoc?: string;
  nroDoc?: string;
  fechaNacimiento?: string;
  domicilioPostal?: string;
  telefono?: string;
}

export interface RolInfo {
  id: number | string;
  nombre: RoleName;
  nombreAmigable: string;
}

export interface User {
  id: number | string;
  username: string;
  email: string;
  estado?: string;
  tieneContrasena?: boolean;
  persona?: PersonaInfo;
  roles: RolInfo[];
  permisos: string[];
  datosCompletos: boolean;

  // Visual/form helpers for components
  name: string;
  role?: string;
  documento?: string;
  telefono?: string;
  domicilioPostal?: string;
}

export interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

export interface AuthContextType extends AuthState {
  login: (identificador: string, password: string) => Promise<User>;
  loginWithOAuthCode: (code: string) => Promise<User>;
  updateUser: (updatedFields: Partial<User>) => void;
  logout: () => Promise<void>;
  hasPermission: (permiso: string | string[]) => boolean;
  hasRole: (role: RoleName | RoleName[]) => boolean;
  /** Aviso de lo que pasó con la sesión en otra pestaña (otra cuenta, sesión cerrada); null si no hay. */
  avisoSesion: string | null;
  descartarAvisoSesion: () => void;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  tokenType?: string;
  expiresIn?: number;
}

export interface RefreshResponse {
  accessToken: string;
  refreshToken: string;
  tokenType?: string;
  expiresIn?: number;
}

export interface RegisterData {
  username: string;
  email: string;
  password: string;
  nombres: string;
  apellidos: string;
  tipoDoc?: string;
  nroDoc?: string;
  fechaNacimiento?: string;
}

export interface RegisterResponse {
  id: number | string;
}

export interface FieldErrors {
  username?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  nombres?: string;
  apellidos?: string;
  tipoDoc?: string;
  nroDoc?: string;
  fechaNacimiento?: string;
  domicilioPostal?: string;
  telefono?: string;
}

export interface UpdateProfileData {
  nombres?: string;
  apellidos?: string;
  tipoDoc?: string;
  nroDoc?: string;
  fechaNacimiento?: string;
  domicilioPostal?: string;
  telefono?: string;
}

export interface ChangePasswordData {
  passwordActual?: string;
  passwordNueva: string;
}
