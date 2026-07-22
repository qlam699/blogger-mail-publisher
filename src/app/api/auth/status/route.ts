import { NextResponse } from "next/server";
import { isGmailConnected } from "@/lib/composio";
import { formatComposioError, getComposioUserId } from "@/lib/env";

export async function GET() {
  try {
    const userId = getComposioUserId();
    const gmailConnected = await isGmailConnected(userId);

    return NextResponse.json({ gmailConnected, userId });
  } catch (error) {
    return NextResponse.json(
      { error: formatComposioError(error) },
      { status: 500 },
    );
  }
}
