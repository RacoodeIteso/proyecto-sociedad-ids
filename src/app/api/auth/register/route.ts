import { type NextRequest, NextResponse } from "next/server";
import { withDatabase } from "../../../../middlewares/database.middleware";
import { generateJWT } from "../../../../utils/jwt_generator";
import { hashPassword } from "../../../../utils/password";
import { UserType } from "../../../../types/enums";

const MIN_PASSWORD_LENGTH = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const POST = withDatabase(async (request: NextRequest, db) => {
  try {
    const body = await request.json();
    const username =
      typeof body?.username === "string" ? body.username.trim() : "";
    const email =
      typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!username || !email) {
      return NextResponse.json(
        { success: false, error: "Username y Email son obligatorios." },
        { status: 400 }
      );
    }

    if (!EMAIL_PATTERN.test(email)) {
      return NextResponse.json(
        { success: false, error: "El correo electrónico no es válido." },
        { status: 400 }
      );
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      return NextResponse.json(
        {
          success: false,
          error: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`,
        },
        { status: 400 }
      );
    }

    // Inserta el nuevo usuario con los campos de tu tabla
    const { data: newUser, error } = await db
      .from("User")
      .insert({
        name: username,
        username,
        email,
        passwordHash: hashPassword(password),
        externalAuthProvider: "local",
        notificationsEnabled: true,
        type: UserType.REGULAR_USER,
      })
      .select("id, name, username, email, type")
      .single();

    if (error?.code === "23505") {
      return NextResponse.json(
        { success: false, error: "El usuario o correo ya están registrados." },
        { status: 409 }
      );
    }

    if (error || !newUser) {
      return NextResponse.json(
        { success: false, error: error?.message || "No se pudo crear la cuenta." },
        { status: 500 }
      );
    }

    const token = generateJWT({
      id: newUser.id,
      email: newUser.email,
      name: newUser.name,
      role: newUser.type,
    });

    const response = NextResponse.json({
      success: true,
      data: { token, user: newUser },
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
      { success: false, error: "Error procesando el registro." },
      { status: 500 }
    );
  }
});
