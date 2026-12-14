"use server";

import { redirect } from "next/navigation";

import { getSiteUrl } from "@/lib/site-url";
import { createSupabaseServerContext } from "@/lib/supabase/server";
import { runAuthOperation } from "@/lib/supabase/auth-operation";
import type { AuthFailureKind } from "@/lib/supabase/auth-errors";
import {
  uploadUserAvatar,
  validateAvatarFile,
} from "@/services/profile/avatar.service";

export type AuthActionState = {
  ok: boolean;
  message?: string;
  failureKind?: AuthFailureKind;
  retryAfterMs?: number;
};

function getString(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

export async function signInAction(
  _state: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = getString(formData, "email");
  const password = getString(formData, "password");

  if (!email || !password) {
    return {
      ok: false,
      message: "Informe email e senha.",
    };
  }

  const context = await createSupabaseServerContext();

  if (!context) {
    return {
      ok: false,
      message: "Configure as variaveis do Supabase para ativar o acesso.",
    };
  }

  const result = await runAuthOperation("sign_in", context, (auth) =>
    auth.signInWithPassword({ email, password }),
  );
  if (result.failure) return result.failure;

  redirect("/dashboard");
}

export async function signUpAction(
  _state: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const name = getString(formData, "name");
  const email = getString(formData, "email");
  const password = getString(formData, "password");
  const avatar = validateAvatarFile(formData.get("avatar"));

  if (avatar.error) {
    return { ok: false, message: avatar.error };
  }

  if (!name || !email || !password) {
    return {
      ok: false,
      message: "Preencha nome, email e senha.",
    };
  }

  if (password.length < 6) {
    return {
      ok: false,
      message: "A senha deve ter pelo menos 6 caracteres.",
    };
  }

  const context = await createSupabaseServerContext();

  if (!context) {
    return {
      ok: false,
      message: "Configure as variaveis do Supabase para ativar o cadastro.",
    };
  }

  const result = await runAuthOperation("sign_up", context, (auth) =>
    auth.signUp({
      email,
      password,
      options: {
        data: { name },
        emailRedirectTo: `${getSiteUrl()}/auth/confirm`,
      },
    }),
  );
  if (result.failure) {
    if (result.code === "email_exists" || result.code === "user_already_exists") {
      return {
        ok: true,
        message: "Cadastro criado. Verifique seu email para confirmar o acesso.",
      };
    }
    return result.failure;
  }
  const { data } = result.response;
  const { supabase } = context;

  let message = "Cadastro criado. Verifique seu email para confirmar o acesso.";

  if (avatar.file && data.session && data.user) {
    const uploadedAvatar = await uploadUserAvatar(supabase, data.user.id, avatar.file);

    if (uploadedAvatar.path) {
      await supabase
        .from("profiles")
        .update({ avatar_path: uploadedAvatar.path })
        .eq("id", data.user.id);
    } else {
      message =
        "Cadastro criado. Sua foto poderá ser adicionada depois em Configurações.";
    }
  } else if (avatar.file) {
    message =
      "Cadastro criado. Confirme seu email e depois adicione sua foto em Configurações.";
  }

  return {
    ok: true,
    message,
  };
}

export async function recoverPasswordAction(
  _state: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = getString(formData, "email");

  if (!email) {
    return {
      ok: false,
      message: "Informe seu email.",
    };
  }

  const context = await createSupabaseServerContext();

  if (!context) {
    return {
      ok: false,
      message: "Configure as variaveis do Supabase para recuperar senha.",
    };
  }

  const result = await runAuthOperation("recover_password", context, (auth) =>
    auth.resetPasswordForEmail(email, {
      redirectTo: `${getSiteUrl()}/auth/callback?next=/reset-password`,
    }),
  );
  if (result.failure && result.code !== "user_not_found") return result.failure;

  return {
    ok: true,
    message:
      "Se houver uma conta com esse e-mail, você receberá as instruções para redefinir a senha.",
  };
}

export async function updatePasswordAction(
  _state: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const password = getString(formData, "password");
  const confirmation = getString(formData, "confirmation");

  if (password.length < 6) {
    return {
      ok: false,
      message: "A senha deve ter pelo menos 6 caracteres.",
    };
  }

  if (password !== confirmation) {
    return {
      ok: false,
      message: "As senhas nao conferem.",
    };
  }

  const context = await createSupabaseServerContext();

  if (!context) {
    return {
      ok: false,
      message: "Configure as variaveis do Supabase para alterar senha.",
    };
  }

  const result = await runAuthOperation("update_password", context, (auth) =>
    auth.updateUser({ password }),
  );
  if (result.failure) return result.failure;

  redirect("/dashboard");
}

export async function signOutAction() {
  const context = await createSupabaseServerContext();
  if (context) {
    const result = await runAuthOperation("sign_out", context, (auth) =>
      auth.signOut(),
    );
    if (result.failure && result.failure.failureKind !== "sessionExpired") {
      redirect("/auth/signout-unavailable");
    }
  }
  redirect("/login");
}
