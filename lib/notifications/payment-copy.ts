export function downPaymentNotificationCopy(text: string) {
  return text
    .replace(/\breservation (?:deposit|payment)(s?)\b/gi, (phrase, plural: string) =>
      (phrase.startsWith("R") ? "Down payment" : "down payment") + plural)
    .replace("Deposit confirmed by support", "Down payment confirmed by support")
    .replace("Support confirmed a deposit on your behalf.", "Support confirmed a down payment on your behalf.")
    .replace("Your deposit was verified.", "Your down payment was verified.")
    .replace("a deposit proof", "proof of down payment");
}
