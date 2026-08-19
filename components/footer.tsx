import { MessageCircle } from "lucide-react";

import { Button } from "@/components/ui/button";

const CONTACT_URL = "https://x.com/norimkx";

export function Footer() {
  return (
    <footer className="mt-8 flex justify-center pb-4">
      <Button variant="outline" size="sm" asChild>
        <a href={CONTACT_URL} target="_blank" rel="noopener noreferrer">
          <MessageCircle className="h-4 w-4" />
          お問い合わせ
        </a>
      </Button>
    </footer>
  );
}
