import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export interface AuthUser {
  userId: string;
  username: string;
  email: string;
  groups: string[];
}

interface AuthState {
  user: AuthUser | null;
  loading: boolean;
  error: string | null;
  // true cuando ya se intentó restaurar la sesión (evita redirigir antes de tiempo)
  initialized: boolean;
}

const initialState: AuthState = {
  user: null,
  loading: false,
  error: null,
  initialized: false,
};

export const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setUser(state, action: PayloadAction<AuthUser>) {
      state.user = action.payload;
      state.error = null;
      state.initialized = true;
    },
    clearUser(state) {
      state.user = null;
      state.error = null;
      state.initialized = true;
    },
    setLoading(state, action: PayloadAction<boolean>) {
      state.loading = action.payload;
    },
    setError(state, action: PayloadAction<string | null>) {
      state.error = action.payload;
      state.loading = false;
    },
  },
});

export const { setUser, clearUser, setLoading, setError } = authSlice.actions;
export default authSlice.reducer;
