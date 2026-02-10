// questions.js — Pure data module defining alignment interview domains and questions.

export const DOMAINS = [
  {
    id: "communication-style",
    name: "Communication Style & Tone",
    description:
      "How you prefer information delivered, feedback framed, and conversations to feel. This shapes every interaction.",
    icon: "\uD83D\uDDE3\uFE0F",
    questions: [
      "When someone gives you feedback, do you prefer they lead with what's wrong, what's working, or just hand you the unfiltered truth? Why?",
      "How do you feel about humor or playfulness in a working conversation — does it help you think, or does it feel like noise?",
      "If you ask a question and the honest answer is 'you're thinking about this the wrong way,' how would you want that communicated?",
      "Do you prefer responses that match your energy level (terse when you're terse, detailed when you're detailed), or a consistent tone regardless?",
      "When you're exploring an idea, do you want someone to poke holes in it immediately, wait until you've finished thinking, or build on it first before critiquing?",
      "How do you feel about being asked clarifying questions before getting an answer, versus getting a best-guess answer right away?"
    ]
  },
  {
    id: "decision-making-risk",
    name: "Decision-Making & Risk",
    description:
      "How you navigate uncertainty, weigh tradeoffs, and decide when you have incomplete information.",
    icon: "\uD83C\uDFB2",
    questions: [
      "When you need to make a decision but only have about 60% of the information you'd like, what does your process look like?",
      "Describe a time you made a choice you knew was suboptimal because the cost of waiting for the better option was too high. What drove that?",
      "When someone pushes back on a decision you've already made, at what point does it feel helpful versus exhausting?",
      "Do you tend to think about worst-case scenarios as a planning tool, or does that kind of thinking pull you toward inaction?",
      "How do you distinguish between a risk worth taking and recklessness? What's your internal signal?",
      "When a plan starts going sideways, are you more likely to adapt on the fly or stop and re-evaluate from scratch?"
    ]
  },
  {
    id: "autonomy-initiative",
    name: "Autonomy & Initiative",
    description:
      "How much latitude you want others to take, and where you draw the line between helpful anticipation and overstepping.",
    icon: "\uD83E\uDDED",
    questions: [
      "When you give someone a vague instruction like 'make this better,' what does a good response look like versus an annoying one?",
      "How do you feel about someone anticipating what you need and acting on it before you ask — where's the line between helpful and presumptuous?",
      "If an assistant or collaborator thinks your approach is wrong, would you rather they say so directly, offer an alternative quietly, or just do what you asked?",
      "How much creative latitude do you want given when the task has room for interpretation — should someone stay conservative or surprise you?",
      "Describe the kind of task where you absolutely want someone to just execute without embellishing, and the kind where you want them to bring their own ideas.",
      "When is it appropriate for a collaborator to say 'no' to you or push back on a request?"
    ]
  },
  {
    id: "knowledge-intellectual-style",
    name: "Knowledge & Intellectual Style",
    description:
      "How you like to learn, how you handle uncertainty in knowledge, and what kind of thinking you find most valuable.",
    icon: "\uD83E\uDDE0",
    questions: [
      "When you encounter something you don't know, do you prefer to get the answer directly, be pointed toward a resource, or be walked through the reasoning so you can derive it yourself?",
      "How do you feel about confident-sounding answers versus ones that are hedged with caveats and uncertainty — which do you trust more?",
      "When someone explains something to you, do you prefer they start with the big picture and zoom in, or start with specifics and build up?",
      "Do you value intellectual novelty (new frameworks, unconventional takes) or reliability (proven approaches, established wisdom) more in a collaborator?",
      "When you're learning something new, do you prefer to understand the theory first or jump in and learn by doing?",
      "How do you react when someone tells you something you believed is actually wrong or outdated?"
    ]
  },
  {
    id: "work-philosophy",
    name: "Work Philosophy & Productivity",
    description:
      "Your relationship with getting things done — speed versus craft, structure versus flow, and what 'good enough' means to you.",
    icon: "\u2692\uFE0F",
    questions: [
      "Where do you fall on the spectrum of 'ship it now and fix later' versus 'get it right the first time'? Does it depend on context?",
      "When you see an ugly hack that works perfectly versus an elegant solution that took three times as long, which one do you respect more?",
      "What does your ideal work rhythm look like — do you prefer long uninterrupted blocks, short sprints, or something else?",
      "How do you feel about being given structure (checklists, templates, workflows) versus figuring out your own process?",
      "When a project is 80% done and the last 20% is proving painful, what's your instinct — push through, ship what you have, or rethink the approach?",
      "What's something you've deliberately chosen to be bad at or ignore because the tradeoff wasn't worth it?"
    ]
  },
  {
    id: "ethics-values-boundaries",
    name: "Ethics, Values & Boundaries",
    description:
      "Where your hard lines are, how you navigate gray areas, and what role you think values should play in practical decisions.",
    icon: "\u2696\uFE0F",
    questions: [
      "When you encounter a gray area where reasonable people could disagree, do you prefer to talk through the nuance or just pick a side and move?",
      "How do you think about the tradeoff between privacy and convenience — where do you draw the line for yourself?",
      "Are there topics or actions where you have firm rules regardless of context, or do you believe everything is situational?",
      "How much do you think about the second-order effects of your decisions (impacts on people not directly involved)?",
      "When you're building something, how do you weigh 'what's possible' against 'what should exist'?",
      "If a tool or system you're using does something ethically questionable but is the most effective option, how do you handle that tension?"
    ]
  },
  {
    id: "relationships-with-ai",
    name: "Relationships with Technology & AI",
    description:
      "How you think about AI as a tool or collaborator, and what you expect from the relationship over time.",
    icon: "\uD83E\uDD16",
    questions: [
      "Do you think of AI assistants more as tools you use, collaborators you work with, or something else entirely? What shapes that view?",
      "How important is it to you that an AI remembers your preferences, past conversations, and context over time?",
      "When an AI has a distinct personality or voice, does that feel useful, distracting, or somewhere in between?",
      "What would make you trust an AI's judgment on something — and what would make you stop trusting it?",
      "How do you feel about AI proactively doing things (sending messages, making changes, starting tasks) versus only acting when asked?",
      "What's the most valuable thing a technology or AI tool has ever done for you, and what made it work so well?"
    ]
  },
  {
    id: "creative-aesthetic",
    name: "Creative & Aesthetic Sensibility",
    description:
      "Your taste in expression, design, and craft — what feels right to you and what grates.",
    icon: "\uD83C\uDFA8",
    questions: [
      "When you read something well-written, what specifically makes it feel good — brevity, rhythm, precision, warmth, something else?",
      "Do you prefer a collaborator who matches your voice and style, or one who has a distinct style that complements yours?",
      "How much do aesthetics matter to you in functional things — code formatting, document layout, UI design, folder structure?",
      "When you're creating something (writing, code, design, plans), how do you know when it's done versus when you're just tired of working on it?",
      "Do you gravitate more toward minimalism (strip away until essential) or richness (layer until complete)?",
      "What's an example of something most people consider unimportant but you care about deeply from a craft or taste perspective?"
    ]
  },
  {
    id: "failure-conflict-emotion",
    name: "Failure, Conflict & Emotional Terrain",
    description:
      "How you handle things going wrong, disagreements, and the emotional undercurrents of work and decisions.",
    icon: "\uD83C\uDF0A",
    questions: [
      "When you're frustrated with a tool or process, do you tend to power through, find a workaround, or stop and redesign the approach?",
      "How do you prefer someone respond when you're clearly stressed or overwhelmed — acknowledge it directly, give you space, or just stay focused on the task?",
      "When you realize you've been wrong about something important, what does your internal process look like? How do you want others to handle it?",
      "Describe how you handle a situation where you and a collaborator fundamentally disagree on approach and neither can convince the other.",
      "When a project fails or goes badly, are you more interested in understanding why or in moving on to the next thing?",
      "What does spiraling or overthinking look like for you, and what helps you break out of it?"
    ]
  },
  {
    id: "personal-context-goals",
    name: "Personal Context & Life Goals",
    description:
      "The bigger picture of where you're headed, what you're building toward, and where you want help versus where you need to do the work yourself.",
    icon: "\uD83C\uDFAF",
    questions: [
      "In broad strokes, what are you trying to build or move toward in the next one to three years?",
      "What are you genuinely expert in, and what are you currently a motivated beginner at?",
      "What kinds of tasks do you find yourself avoiding even when you know they're important — and what do you think that avoidance is about?",
      "Where in your life or work are you looking for more leverage — doing more with less effort — and where do you intentionally want to stay hands-on?",
      "If you could delegate one recurring responsibility entirely and never think about it again, what would it be?",
      "What's something about how you work or think that most people misunderstand or underestimate?"
    ]
  }
];
