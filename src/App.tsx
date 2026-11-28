import { useEffect } from "react";
import { RouterProvider } from "react-router-dom";
import { router } from "./router";
import { useAppDispatch } from "./stores/hooks";
import { setUser, clearUser, setLoading } from "./stores/auth/authSlice";
import { getSession } from "./stores/auth/authServices";

export default function App() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(setLoading(true));
    getSession()
      .then((user) => {
        if (user) dispatch(setUser(user));
        else dispatch(clearUser());
      })
      .catch(() => dispatch(clearUser()))
      .finally(() => dispatch(setLoading(false)));
  }, [dispatch]);

  return <RouterProvider router={router} />;
}
