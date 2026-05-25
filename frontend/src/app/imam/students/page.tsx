"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function ImamStudentsRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/masoul/students");
  }, [router]);
  return null;
}
