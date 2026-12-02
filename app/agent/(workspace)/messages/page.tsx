import { agentContext } from "@/lib/agents/context";
import { MessagesInbox, type MessageInboxRow } from "@/components/messages/messages-inbox";
export const instant = false;
export default async function AgentMessages(){const {db}=await agentContext();const {data}=await db.rpc("my_booking_message_inbox");return <MessagesInbox rows={(data??[]) as MessageInboxRow[]} basePath="/agent/messages"/>;}
