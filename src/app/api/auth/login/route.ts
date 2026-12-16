import { type NextRequest, NextResponse } from "next/server";
import { withDatabase } from "../../../../middlewares/database.middleware";
import { generateJWT } from "../../../../utils/jwt_generator";
import { verifyPassword } from "../../../../utils/password";
import { UserType } from "../../../../types/enums";

const INVALID_CREDENTIALS = "Correo electrónico o contraseña incorrectos.";

export const POST = withDatabase(async (request: NextRequest, db) => {
  try {
    const body = await request.json();
    const identifier =
      typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const password =
      typeof body?.password === "string" ? body.password : "";

    if (!identifier || !password) {
      return NextResponse.json(
        { success: false, error: INVALID_CREDENTIALS },
        { status: 401 }
      );
    }

    const { data: user, error } = await db
      .from("User")
      .select("id, name, username, email, type, seed, passwordHash")
      .eq("email", identifier)
      .single();

    if (
      error ||
      !user ||
      !verifyPassword(password, user.passwordHash)
    ) {
      return NextResponse.json(
        { success: false, error: INVALID_CREDENTIALS },
        { status: 401 }
      );
    }

    // Normaliza role para que coincida siempre con el enum UserType
    const rawRole = String(user.type || "").toUpperCase();
    // Unknown roles must never inherit administrator privileges.
    const validRole = Object.values(UserType).includes(rawRole as UserType)
      ? (rawRole as UserType)
      : UserType.REGULAR_USER;

    const safeName =
      user.name?.trim() ||
      user.username?.trim() ||
      user.email.split("@")[0];

    const token = generateJWT({
      id: user.id,
      email: user.email,
      name: safeName,
      role: validRole,
    });

    const response = NextResponse.json({
      success: true,
      data: {
        user: {
          id: user.id,
          name: safeName,
          username: user.username,
          email: user.email,
          role: validRole,
          seed: user.seed,
        },
      },
    });

    response.cookies.set("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });

    return response;
  } catch {
    return NextResponse.json(
      { success: false, error: "Error procesando la solicitud de inicio de sesión." },
      { status: 500 }
    );
  }
});
