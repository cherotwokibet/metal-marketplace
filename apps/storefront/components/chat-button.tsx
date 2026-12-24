import { site, whatsappLink } from "@/lib/site"
import { Icon } from "./icons"

/** Shows only when the shop has a number to chat with. */
export const ChatButton = () => site.whatsapp ? (
  <a className="chat-button" href={whatsappLink(`Hello ${site.name}, I have a question about `)} target="_blank" rel="noreferrer"><Icon name="chat" size={22} />Chat on WhatsApp</a>
) : null
