export function PlainTextContent({ text }: { text: string }) {
  return <div className="body">{text.replace(/\r\n?/g, '\n').trim().split(/\n\s*\n/).flatMap((block) => block.split(/\n(?=### )/)).filter(block => block.trim()).map((block, index) => {
    const [first, ...rest] = block.split('\n')
    if (first.startsWith('### ')) {
      return <section key={index}><h2>{first.slice(4)}</h2>{rest.length ? <p>{rest.join('\n')}</p> : null}</section>
    }
    return <p key={index}>{block}</p>
  })}</div>
}
