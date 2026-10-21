import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Mi historia",
  description:
    "La historia detrás del trabajo de Pablo Garrido: curiosidad, docencia, ingeniería metalúrgica, simulación CFD, programación e inteligencia artificial.",
  alternates: { canonical: "/mi-historia" },
  openGraph: {
    title: "Mi historia — Pablo Garrido",
    description:
      "De aprender a enseñar, de comprender los procesos a crear herramientas: una historia de curiosidad, ingeniería y aprendizaje continuo.",
    url: "/mi-historia",
  },
};

const chapters = [
  {
    id: "curiosidad",
    number: "01",
    title: "La curiosidad fue el comienzo",
    paragraphs: [
      "Desde pequeño me gustaba descubrir cómo funcionaban las cosas. Desarmar un objeto, observar sus partes e intentar comprender qué hacía cada una era una manera natural de aprender. No me bastaba con saber que algo funcionaba: quería entender por qué.",
      "Con el tiempo, esa inquietud dejó de ser solamente una curiosidad infantil. Se convirtió en una forma de enfrentar los desafíos: observar, preguntar, experimentar y volver a intentarlo.",
    ],
  },
  {
    id: "ensenar",
    number: "02",
    title: "Aprender me llevó a enseñar",
    paragraphs: [
      "En la universidad conocí MATLAB, uno de los primeros programas que utilizamos en ingeniería. Descubrí que comprendía con cierta facilidad la lógica de la programación y comencé a ayudar a mis compañeros a resolver sus dudas.",
      "Aquellas conversaciones terminaron abriendo una puerta que no había previsto: mi primera ayudantía universitaria. Fue el comienzo de otras experiencias docentes y de una participación cada vez más activa en la vida académica.",
      "Enseñar me dejó una convicción que sigo aplicando: comprender un problema también implica poder explicarlo con claridad. Mientras ayudaba a otros a aprender, yo mismo seguía aprendiendo.",
    ],
  },
  {
    id: "ingenieria",
    number: "03",
    title: "Del experimento al modelo",
    paragraphs: [
      "La Ingeniería Civil Metalúrgica me permitió llevar esa curiosidad a problemas concretos. Durante mi experiencia en CODELCO Chuquicamata estudié experimentalmente fenómenos de mojabilidad e infiltración en minerales oxidados de cobre.",
      "Más adelante, la dinámica de fluidos computacional (CFD) me ofreció otra perspectiva: utilizar modelos numéricos para explorar fenómenos difíciles de observar directamente. Con OpenFOAM y ANSYS Fluent aprendí a conectar geometrías, condiciones físicas, resultados y preguntas de ingeniería.",
      "Ahí entendí que mi interés no estaba limitado a una tecnología. Lo que realmente me motiva es combinar herramientas para comprender mejor un proceso y evaluar posibles soluciones.",
    ],
  },
  {
    id: "mejora",
    number: "04",
    title: "La pregunta que no desaparece",
    paragraphs: [
      "Cuando termino un trabajo, suelo preguntarme si existe una forma de mejorarlo: ¿qué pasaría si cambiara una variable?, ¿cómo podría comprobar mejor un resultado?, ¿estoy resolviendo el problema correcto?",
      "Ese hábito me ha llevado a aprender nuevas herramientas por iniciativa propia. También me hizo notar cuánto tiempo se pierde en tareas repetitivas y detalles manuales que, aunque necesarios, pueden apartarnos del análisis más importante.",
      "Fue precisamente esa necesidad de trabajar mejor la que despertó mi interés por la automatización y, después, por la inteligencia artificial.",
    ],
  },
  {
    id: "futuro",
    number: "05",
    title: "Tecnología al servicio de la ingeniería",
    paragraphs: [
      "No llegué a la inteligencia artificial solamente por entusiasmo ante una tecnología nueva. Llegué buscando formas de automatizar tareas, organizar información y dedicar más tiempo a investigar, interpretar resultados y tomar decisiones fundamentadas.",
      "Hoy conecto mi formación en metalurgia con simulación, programación, análisis de datos y desarrollo de software. Me interesa construir soluciones útiles, contrastables y aplicables a problemas reales de ingeniería.",
      "La tecnología seguirá cambiando. Por eso, más que aprender una herramienta determinada, quiero conservar la capacidad de estudiar por mi cuenta, cuestionar lo que hago y encontrar nuevas maneras de aportar.",
    ],
  },
] as const;

export default function MiHistoriaPage() {
  return (
    <article className="mx-auto max-w-5xl px-6 pb-24 pt-16 md:pt-24">
      <nav aria-label="Ruta de navegación" className="text-xs text-muted">
        <Link href="/" className="transition-colors hover:text-accent">
          Inicio
        </Link>
        <span className="mx-3" aria-hidden="true">
          /
        </span>
        <span aria-current="page">Mi historia</span>
      </nav>

      <header className="max-w-3xl border-b border-line pb-14 pt-12 md:pb-18 md:pt-16">
        <p className="text-xs font-medium tracking-[0.22em] text-accent uppercase">
          La persona detrás del ingeniero
        </p>
        <h1 className="mt-5 font-serif text-5xl leading-[1.05] tracking-tight md:text-7xl">
          Mi historia<span className="text-accent">.</span>
        </h1>
        <p className="mt-8 max-w-2xl font-serif text-2xl leading-snug md:text-3xl">
          La curiosidad fue el comienzo. La ingeniería me dio las herramientas para llevarla más
          lejos.
        </p>
        <p className="mt-5 max-w-2xl leading-8 text-muted">
          Mi recorrido no comenzó con una especialidad ni con un software. Comenzó con preguntas,
          con el gusto por aprender y con la inquietud de encontrar una manera mejor de hacer las
          cosas.
        </p>
      </header>

      <div className="grid gap-12 pt-14 md:grid-cols-[190px_minmax(0,1fr)] md:gap-20">
        <aside className="self-start md:sticky md:top-28" aria-label="Capítulos de mi historia">
          <p className="text-xs font-medium tracking-[0.2em] text-accent uppercase">
            El recorrido
          </p>
          <nav aria-label="Ir a un capítulo" className="mt-5 flex flex-wrap gap-3 md:flex-col">
            {chapters.map((chapter) => (
              <a
                key={chapter.id}
                href={`#${chapter.id}`}
                className="text-sm leading-relaxed text-muted transition-colors hover:text-accent"
              >
                <span className="mr-2 text-accent">{chapter.number}</span>
                {chapter.title}
              </a>
            ))}
          </nav>
        </aside>

        <div className="min-w-0">
          {chapters.map((chapter) => (
            <section
              key={chapter.id}
              id={chapter.id}
              aria-labelledby={`titulo-${chapter.id}`}
              className="scroll-mt-28 border-b border-line pb-12 pt-2 first:pt-0 last:border-b-0 md:pb-16"
            >
              <p className="text-xs font-semibold tracking-[0.18em] text-accent">
                {chapter.number} / 05
              </p>
              <h2
                id={`titulo-${chapter.id}`}
                className="mt-4 font-serif text-3xl leading-tight tracking-tight md:text-4xl"
              >
                {chapter.title}
              </h2>
              <div className="mt-6 space-y-5 text-base leading-8 text-muted">
                {chapter.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </section>
          ))}

          <blockquote className="mt-8 border-l-2 border-accent bg-surface px-6 py-8 md:px-10 md:py-10">
            <p className="font-serif text-2xl leading-snug md:text-3xl">
              Quizás lo más bonito de mi historia es que nunca dejé de ser ese niño curioso.
            </p>
            <p className="mt-5 font-serif text-xl italic text-accent md:text-2xl">
              Simplemente encontré nuevas maneras de descubrir el mundo.
            </p>
          </blockquote>

          <div className="mt-12 flex flex-wrap items-center gap-4">
            <Link
              href="/proyectos"
              className="inline-flex items-center gap-3 bg-ink px-6 py-3 text-sm text-bg transition-colors hover:bg-accent"
            >
              Ver proyectos <span aria-hidden="true">↗</span>
            </Link>
            <Link
              href="/cv"
              className="inline-flex items-center gap-3 border border-line px-6 py-3 text-sm transition-colors hover:border-accent hover:text-accent"
            >
              Conocer mi trayectoria profesional <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
