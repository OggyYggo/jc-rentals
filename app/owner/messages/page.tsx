import { createClient } from "@/lib/supabase/server";
import { MessagesInbox, type MessageInboxRow } from "@/components/messages/messages-inbox";

export const instant = false;

export default async function OwnerMessagesPage() { const db=await createClient();const {data}=await db.rpc("my_booking_message_inbox");return <MessagesInbox rows={(data??[]) as MessageInboxRow[]} basePath="/owner/messages"/>; }
