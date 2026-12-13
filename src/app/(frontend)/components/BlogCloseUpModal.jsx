"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import {
  FiX,
  FiChevronLeft,
  FiChevronRight,
  FiCalendar,
  FiMapPin,
  FiMail,
  FiTrash2,
  FiHeart,
  FiEdit2,
} from "react-icons/fi";
import { apiFetch } from "../../../lib/api";
import Button from "./ui/Button";
import Card from "./ui/Card";
import Alert from "./ui/Alert";
import { Input, Textarea } from "./ui/Input";

function formatSmartDate(dateString) {
  if (!dateString) return null;

  const eventDate = new Date(dateString);
  if (Number.isNaN(eventDate.getTime())) return null;

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const eventDayStart = new Date(
    eventDate.getFullYear(),
    eventDate.getMonth(),
    eventDate.getDate()
  );

  const formatted = new Intl.DateTimeFormat("es-MX", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(eventDate);

  const isUpcoming = eventDayStart >= todayStart;

  return {
    isUpcoming,
    label: isUpcoming
      ? `Evento próximo: ${formatted}`
      : `Evento situado el ${formatted}`,
  };
}

// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: legacy function, split it before adding features
export default function BlogCloseUpModal({
  post,
  onClose,
  isAdmin,
  onRefresh,
}) {
  const [activeImgIndex, setActiveImgIndex] = useState(0);
  const [email, setEmail] = useState("");
  const [emailStatus, setEmailStatus] = useState({ type: "", text: "" });
  const [sending, setSending] = useState(false);
  const [retiring, setRetiring] = useState(false);
  const [liked, setLiked] = useState(Boolean(post?.likedByMe));
  const [likeCount, setLikeCount] = useState(Number(post?.likeCount ?? 0));
  const [liking, setLiking] = useState(false);
  const [editing, setEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editStatus, setEditStatus] = useState({ type: "", text: "" });
  const [editForm, setEditForm] = useState({
    title: "",
    content: "",
    eventStartDate: "",
    eventEndDate: "",
    location: "",
    registrationUrl: "",
    imageUrlsText: "",
    publicationType: "EVENT",
  });

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === "Escape") onClose();
    }
    if (post) {
      document.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [post, onClose]);

  if (!post) return null;

  const images =
    Array.isArray(post.imageUrls) && post.imageUrls.length > 0
      ? post.imageUrls
      : ["/images/evento.webp"];

  const dateInfo = formatSmartDate(post.eventStartDate || post.publishedAt);
  const currentImage = images[activeImgIndex] || images[0];

  const isEvent =
    String(post.publicationType || "").toUpperCase() === "EVENT";
  const isPersisted = !String(post.id).startsWith("demo-");

  const handleRequestInfo = async (event) => {
    event.preventDefault();
    setEmailStatus({ type: "", text: "" });

    if (!email.trim()) {
      setEmailStatus({ type: "error", text: "Escribe tu correo electrónico." });
      return;
    }

    setSending(true);
    const res = await apiFetch(`/api/calendar/${post.id}/request-info`, {
      method: "POST",
      body: JSON.stringify({ email: email.trim() }),
    });
    setSending(false);

    if (!res.success) {
      setEmailStatus({
        type: "error",
        text: res.error || "No se pudo enviar la información.",
      });
      return;
    }

    setEmailStatus({
      type: "success",
      text: res.data?.emailSent
        ? "Enviamos la información del evento a tu correo."
        : "Solicitud registrada. Enviamos la información a tu correo.",
    });
  };

  const toDateInput = (value) => {
    if (!value) return "";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? ""
      : date.toISOString().slice(0, 10);
  };

  const startEditing = () => {
    setEditForm({
      title: post.title || "",
      content: post.content || "",
      eventStartDate: toDateInput(post.eventStartDate),
      eventEndDate: toDateInput(post.eventEndDate),
      location: post.location || "",
      registrationUrl: post.registrationUrl || "",
      imageUrlsText: (post.imageUrls || []).join("\n"),
      publicationType: post.publicationType || "EVENT",
    });
    setEditStatus({ type: "", text: "" });
    setEditing(true);
  };

  const handleSaveEdit = async (event) => {
    event.preventDefault();
    setEditStatus({ type: "", text: "" });

    const imageUrls = editForm.imageUrlsText
      .split("\n")
      .map((url) => url.trim())
      .filter(Boolean);

    if (imageUrls.length > 3) {
      setEditStatus({
        type: "error",
        text: "Puedes adjuntar como máximo 3 imágenes.",
      });
      return;
    }

    const startIso = editForm.eventStartDate
      ? new Date(editForm.eventStartDate).toISOString()
      : new Date().toISOString();

    setSavingEdit(true);
    const endpoint = isEvent
      ? `/api/calendar/${post.id}`
      : `/api/blog/${post.id}`;
    const res = await apiFetch(endpoint, {
      method: "PATCH",
      body: JSON.stringify({
        title: editForm.title,
        content: editForm.content,
        publicationType: editForm.publicationType,
        eventStartDate: startIso,
        eventEndDate: editForm.eventEndDate
          ? new Date(editForm.eventEndDate).toISOString()
          : startIso,
        location: editForm.location || null,
        registrationUrl: editForm.registrationUrl || null,
        imageUrls,
      }),
    });
    setSavingEdit(false);

    if (!res.success) {
      setEditStatus({
        type: "error",
        text: res.error || "No se pudo guardar la publicación.",
      });
      return;
    }

    if (onRefresh) await onRefresh();
    onClose();
  };

  const handleToggleLike = async () => {
    if (!isPersisted) return;

    setLiking(true);
    const res = await apiFetch(`/api/blog/${post.id}/like`, {
      method: liked ? "DELETE" : "POST",
    });
    setLiking(false);

    if (!res.success) {
      alert(res.error || "No se pudo registrar tu me gusta.");
      return;
    }

    const nextLiked = Boolean(res.liked);
    setLiked(nextLiked);
    setLikeCount((prev) => (nextLiked ? prev + 1 : Math.max(0, prev - 1)));
  };

  const handleRetire = async () => {
    const confirmed = window.confirm(
      `¿Retirar "${post.title}" de los eventos publicados?`
    );
    if (!confirmed) return;

    setRetiring(true);
    const res = await apiFetch(`/api/calendar/${post.id}/hide`, {
      method: "POST",
    });
    setRetiring(false);

    if (!res.success) {
      alert(res.error || "No se pudo retirar el evento.");
      return;
    }

    if (onRefresh) await onRefresh();
    onClose();
  };

  const nextImage = () => {
    setActiveImgIndex((prev) => (prev + 1) % images.length);
  };

  const prevImage = () => {
    setActiveImgIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#010736]/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      onClick={onClose}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="blog-modal-title"
    >
      <Card
        variant="dark"
        className="relative w-full max-w-4xl p-6 sm:p-10 text-[#FFFAEA] my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Botón cerrar */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar detalle"
          className="absolute top-5 right-5 w-10 h-10 rounded-full bg-white/10 hover:bg-[#9747FF] text-[#FFFAEA] flex items-center justify-center transition-colors cursor-pointer"
        >
          <FiX className="w-5 h-5" />
        </button>

        {/* Contenedor principal en 2 columnas */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          {/* Columna izquierda: Imagen principal */}
          <div className="md:col-span-5">
            <div className="relative w-full aspect-[4/5] rounded-2xl overflow-hidden border border-[#9FA1FF]/25 shadow-lg bg-[#010736]">
              <Image
                src={currentImage}
                alt={post.title}
                fill
                sizes="(max-width: 768px) 100vw, 360px"
                className="object-cover"
              />
            </div>
          </div>

          {/* Columna derecha: Título, Fecha inteligente, Texto completo y Botón */}
          <div className="md:col-span-7 flex flex-col justify-between h-full">
            <div>
              <h2
                id="blog-modal-title"
                className="font-lalezar text-4xl sm:text-5xl text-[#9FA1FF] leading-tight pr-10"
              >
                {post.title}
              </h2>

              {/* Fecha inteligente */}
              {dateInfo && (
                <div className="mt-2 inline-flex items-center gap-2 font-jost text-sm sm:text-base font-medium text-[#FFFAEA]/85">
                  <FiCalendar className="w-4 h-4 text-[#9FA1FF]" />
                  <span>{dateInfo.label}</span>
                </div>
              )}

              {post.location && (
                <div className="mt-1 flex items-center gap-2 font-jost text-sm text-[#FFFAEA]/75">
                  <FiMapPin className="w-4 h-4 text-[#9FA1FF]" />
                  <span>{post.location}</span>
                </div>
              )}

              {/* Contenido completo del post */}
              <div className="mt-6 font-jost text-base sm:text-[17px] leading-relaxed text-[#FFFAEA] whitespace-pre-line max-h-[260px] overflow-y-auto pr-2">
                {post.content}
              </div>
            </div>

            {editing && (
              <form
                onSubmit={handleSaveEdit}
                className="mt-6 space-y-3 rounded-2xl border border-[#9FA1FF]/25 bg-[#070E4A]/60 p-4 font-jost"
              >
                <Input
                  label="Título"
                  type="text"
                  required
                  value={editForm.title}
                  onChange={(e) =>
                    setEditForm({ ...editForm, title: e.target.value })
                  }
                />

                <Textarea
                  label="Descripción"
                  rows={3}
                  required
                  value={editForm.content}
                  onChange={(e) =>
                    setEditForm({ ...editForm, content: e.target.value })
                  }
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Fecha inicio"
                    type="date"
                    required
                    value={editForm.eventStartDate}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        eventStartDate: e.target.value,
                      })
                    }
                  />
                  <Input
                    label="Fecha fin"
                    type="date"
                    required
                    value={editForm.eventEndDate}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        eventEndDate: e.target.value,
                      })
                    }
                  />
                </div>

                <Input
                  label="Lugar / medio de contacto"
                  type="text"
                  value={editForm.location}
                  onChange={(e) =>
                    setEditForm({ ...editForm, location: e.target.value })
                  }
                />

                <Input
                  label="Enlace de inscripción"
                  type="url"
                  value={editForm.registrationUrl}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      registrationUrl: e.target.value,
                    })
                  }
                />

                <Textarea
                  label="URLs de imágenes (máximo 3, una por línea)"
                  rows={2}
                  value={editForm.imageUrlsText}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      imageUrlsText: e.target.value,
                    })
                  }
                />

                <Alert type={editStatus.type || "info"}>
                  {editStatus.text}
                </Alert>

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditing(false)}
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    loading={savingEdit}
                  >
                    Guardar cambios
                  </Button>
                </div>
              </form>
            )}

            {/* Acción inferior: Próximo evento -> Calendario */}
            <div className="mt-8 pt-4 border-t border-[#9FA1FF]/20 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                {isPersisted && (
                  <button
                    type="button"
                    onClick={handleToggleLike}
                    disabled={liking}
                    aria-label={liked ? "Quitar me gusta" : "Dar me gusta"}
                    className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                      liked
                        ? "border-[#9747FF] bg-[#9747FF]/25 text-[#FFFAEA]"
                        : "border-[#9FA1FF]/40 text-[#9FA1FF] hover:bg-[#9FA1FF]/10"
                    }`}
                  >
                    <FiHeart
                      className="w-4 h-4"
                      fill={liked ? "currentColor" : "none"}
                    />
                    <span>{likeCount}</span>
                  </button>
                )}

                {dateInfo?.isUpcoming ? (
                  <Button
                    href="/calendar"
                    variant="primary"
                    size="sm"
                    onClick={onClose}
                    className="font-jost"
                  >
                    <FiCalendar className="w-4 h-4" />
                    <span>Próximo evento</span>
                  </Button>
                ) : (
                  <span className="font-jost text-xs uppercase tracking-wider text-[#FFFAEA]/50">
                    Archivo histórico Racoode
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {post.registrationUrl && (
                  <Button
                    href={post.registrationUrl}
                    variant="secondary"
                    size="sm"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-jost"
                  >
                    Registro / Más info ↗
                  </Button>
                )}

                {isAdmin && isPersisted && !editing && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={startEditing}
                    className="font-jost"
                  >
                    <FiEdit2 className="w-4 h-4" />
                    <span>Editar</span>
                  </Button>
                )}
              </div>
            </div>

            {isEvent && isPersisted && (
              <div className="mt-4 space-y-3">
                <form
                  onSubmit={handleRequestInfo}
                  className="flex flex-col sm:flex-row sm:items-end gap-2"
                >
                  <Input
                    label="Recibe la información por correo"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tu@correo.com"
                    wrapperClassName="flex-1"
                    className="py-2.5"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    loading={sending}
                    className="font-jost shrink-0"
                  >
                    <FiMail className="w-4 h-4" />
                    <span>Enviar</span>
                  </Button>
                </form>

                <Alert type={emailStatus.type || "info"}>
                  {emailStatus.text}
                </Alert>

                {isAdmin && (
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    loading={retiring}
                    onClick={handleRetire}
                    className="font-jost"
                  >
                    <FiTrash2 className="w-4 h-4" />
                    <span>Retirar evento</span>
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Carrusel inferior de imágenes adicionales */}
        {images.length > 1 && (
          <div className="mt-8 pt-6 border-t border-[#9FA1FF]/20">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={prevImage}
                aria-label="Imagen anterior"
                className="w-9 h-9 shrink-0 rounded-full bg-white/10 hover:bg-[#9747FF] flex items-center justify-center transition-colors cursor-pointer"
              >
                <FiChevronLeft className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3 overflow-x-auto py-1">
                {images.map((imgUrl, idx) => (
                  <button
                    key={`${imgUrl}-${idx}`}
                    type="button"
                    onClick={() => setActiveImgIndex(idx)}
                    className={`relative w-24 h-20 sm:w-28 sm:h-24 shrink-0 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                      activeImgIndex === idx
                        ? "border-[#9747FF] scale-105 shadow-md"
                        : "border-transparent opacity-65 hover:opacity-100"
                    }`}
                  >
                    <Image
                      src={imgUrl}
                      alt={`${post.title} vista ${idx + 1}`}
                      fill
                      sizes="120px"
                      className="object-cover"
                    />
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={nextImage}
                aria-label="Siguiente imagen"
                className="w-9 h-9 shrink-0 rounded-full bg-white/10 hover:bg-[#9747FF] flex items-center justify-center transition-colors cursor-pointer"
              >
                <FiChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}