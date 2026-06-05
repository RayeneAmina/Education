"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function ImamLoginRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/masoul/login");
  }, [router]);
  return null;
}
