type Props = {
  // One line: what's missing and how to fill it.
  message: string
}

// What a list or screen shows before it has anything in it. Its one action is the screen's
// own control beside it, such as the header's Add or the weigh-in form, so it carries no
// button of its own (decision 0059).
export const EmptyState = ({ message }: Props) => <p className="text-muted">{message}</p>
