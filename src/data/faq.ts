import type { FaqItem } from './types'

export const FAQS: readonly FaqItem[] = [
  {
    id: 'how-to-register',
    question: 'How do I register?',
    answer:
      'Open your event, pay the fee by UPI and fill in the form with your details and the Transaction ID (UTR) from your payment.',
  },
  {
    id: 'confirmation',
    question: 'How will I know I am confirmed?',
    answer:
      'Faculty check your Transaction ID. After that, the WhatsApp coordinator sends you the group link, or a message with the reason if the registration was rejected.',
  },
  {
    id: 'rejected-retry',
    question: 'My registration was rejected. Can I try again?',
    answer: 'Yes. If the payment details were wrong, register again with the correct payment.',
  },
  {
    id: 'contact-help',
    question: 'Who do I contact for help?',
    answer:
      'Student coordinators of every department are listed in the Team book above. Tap a number to call.',
  },
] as const
