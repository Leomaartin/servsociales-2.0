"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export default function ScrollAnimations() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === "undefined") return;

    let observer: IntersectionObserver | null = null;

    const setupObserver = () => {
      if (observer) {
        observer.disconnect();
      }

      const elements = document.querySelectorAll<HTMLElement>(
        ".scroll-reveal, .scroll-reveal-scale, .scroll-reveal-left, .scroll-reveal-right, [data-scroll-reveal]"
      );

      // En celulares/pantallas chicas no usamos aparición progresiva: mostrar todo inmediatamente
      const isMobile = window.matchMedia("(max-width: 768px)").matches;
      if (isMobile) {
        elements.forEach((el) => {
          el.classList.add("is-revealed");
        });
        return;
      }

      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-revealed");
              observer?.unobserve(entry.target);
            }
          });
        },
        {
          rootMargin: "0px 0px -50px 0px",
          threshold: 0.08,
        }
      );

      elements.forEach((el) => {
        // Si ya fue revelado, no volver a ocultar
        if (el.classList.contains("is-revealed")) return;

        // Comprobar si ya está visible en el viewport al cargar
        const rect = el.getBoundingClientRect();
        const isInViewport = rect.top < window.innerHeight - 20 && rect.bottom > 0;

        if (isInViewport) {
          el.classList.add("is-revealed");
        } else {
          observer?.observe(el);
        }
      });
    };

    // Ejecutar al montar / cambiar de ruta
    const timer = setTimeout(() => {
      setupObserver();
    }, 60);

    // Observar mutaciones DOM para contenido dinámico (filtros, tabs, datos asincrónicos)
    let mutationTimer: NodeJS.Timeout | null = null;
    const mutationObserver = new MutationObserver(() => {
      if (mutationTimer) clearTimeout(mutationTimer);
      mutationTimer = setTimeout(() => {
        setupObserver();
      }, 120);
    });

    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      clearTimeout(timer);
      if (mutationTimer) clearTimeout(mutationTimer);
      if (observer) observer.disconnect();
      mutationObserver.disconnect();
    };
  }, [pathname]);

  return null;
}
