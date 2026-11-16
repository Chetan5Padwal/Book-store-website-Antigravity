import React from 'react';
import { MessageSquare } from 'lucide-react';

export default function WhatsAppFloat() {
  const whatsappNumber = "919822012345";
  const defaultMessage = encodeURIComponent(
    "Namaste Chaitanya Stationers! I have a question regarding book availability / stationery order."
  );

  return (
    <a
      href={`https://wa.me/${whatsappNumber}?text=${defaultMessage}`}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-6 right-6 z-40 flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-3 rounded-full shadow-2xl hover:scale-105 transition-all duration-200 group"
      title="Chat with Chaitanya Stationers on WhatsApp"
    >
      <div className="relative">
        <MessageSquare className="w-5 h-5 fill-white" />
        <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-amber-400 rounded-full animate-ping" />
      </div>
      <span className="hidden sm:inline font-semibold text-xs tracking-wide">
        Talegaon Shop Help
      </span>
    </a>
  );
}
