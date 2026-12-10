import toast from "react-hot-toast";
import { getErrorMessage } from "../api/client";

/** Instant toast feedback for every action. */
export const notify = {
  success: (message) => toast.success(message),
  error: (err, fallback) => toast.error(typeof err === "string" ? err : getErrorMessage(err, fallback)),
};
