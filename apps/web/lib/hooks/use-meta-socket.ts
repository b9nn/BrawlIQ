"use client";

import { useEffect, useRef } from "react";
import { io, type Socket } from "socket.io-client";
import { useQueryClient } from "@tanstack/react-query";
import type { MetaAlert } from "@brawliq/shared";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export function useMetaSocket(onAlert?: (alert: MetaAlert) => void) {
  const socketRef = useRef<Socket | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    const socket = io(API_BASE, {
      path: "/socket.io",
      transports: ["websocket", "polling"],
      reconnectionAttempts: 3,
      timeout: 5000,
    });

    socketRef.current = socket;

    socket.on("meta:alert", (alert: MetaAlert) => {
      onAlert?.(alert);
      queryClient.invalidateQueries({ queryKey: ["meta", "alerts"] });
      queryClient.invalidateQueries({ queryKey: ["meta", "dashboard"] });
    });

    socket.on("connect_error", () => {
      // Socket.io server not available — fail silently
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [onAlert, queryClient]);
}
