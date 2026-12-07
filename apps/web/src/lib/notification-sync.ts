"use client";

import { useEffect, useRef } from "react";

// BUG-20: báo cho menu người nhà tải lại số thông báo chưa đọc ngay khi
// trang Thông báo đánh dấu đã đọc (trước đây phải chờ lượt hỏi 60 giây).
const NOTIFICATIONS_CHANGED = "pt:notifications-changed";

export function announceNotificationsChanged(): void {
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
}

export function useNotificationsChanged(onChange: () => void): void {
  const handlerRef = useRef(onChange);
  handlerRef.current = onChange;

  useEffect(() => {
    const listener = () => handlerRef.current();
    window.addEventListener(NOTIFICATIONS_CHANGED, listener);
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED, listener);
  }, []);
}
