'use client';

// Adapted from Animate UI's components-page-transition registry.
// Each router supplies its own key. Keep only slide and shared-element motion.
import * as React from 'react';
import { AnimateView } from 'motion/react-animate-view';
import { ease, useShouldReduceMotion } from '@animate-ui/react/utils/motion';

const CLIP =
  ':root[data-page-transition]::view-transition-old(root){display:none}:root[data-page-transition]::view-transition-new(root){animation:none}' +
  '::view-transition-image-pair(*.page-transition){overflow:clip}' +
  '::view-transition-group(*.page-transition-shared){z-index:1;overflow:clip}' +
  '::view-transition-old(*.page-transition-shared),::view-transition-new(*.page-transition-shared){height:100%;object-fit:cover}';

const SHARE = { duration: 0.28, ease: ease.resize };

const radii = new Map<string, string>();

// Only a page change hides the old page: other view transitions (a theme
// switch) keep theirs.
let marks = 0;

function markRoot() {
  const root = document.documentElement;
  const mark = ++marks;
  root.setAttribute('data-page-transition', '');
  const transition = (
    document as Document & { activeViewTransition?: ViewTransition | null }
  ).activeViewTransition;
  const done = transition
    ? transition.finished
    : new Promise((resolve) => requestAnimationFrame(resolve)).then(() =>
        Promise.all(
          root
            .getAnimations({ subtree: true })
            .filter((animation) =>
              (
                animation.effect as KeyframeEffect | null
              )?.pseudoElement?.startsWith('::view-transition'),
            )
            .map((animation) => animation.finished),
        ),
      );
  void done
    .catch(() => {})
    .finally(() => {
      if (mark === marks) root.removeAttribute('data-page-transition');
    });
}

function morphRadius(name: string, from: string | undefined, to: string) {
  if (!from || from === to) return;
  const animation = document.documentElement.animate(
    { borderRadius: [from, to] },
    {
      pseudoElement: `::view-transition-group(${name})`,
      duration: SHARE.duration * 1000,
      easing: `cubic-bezier(${SHARE.ease.join(',')})`,
      fill: 'both',
    },
  );
  const transition = (
    document as Document & { activeViewTransition?: ViewTransition | null }
  ).activeViewTransition;
  transition?.finished.finally(() => animation.cancel());
}

type PageTransitionEffect = 'slide';
type PageTransitionProps = React.ComponentProps<'div'> & {
  pageKey: React.Key;
  back?: boolean;
};

function PageTransition({pageKey, back = false, children, ...props}: PageTransitionProps) {
  const reduce = useShouldReduceMotion();
  const direction = React.useRef(back);
  React.useLayoutEffect(() => { direction.current = back }, [back]);
  const slide = (types: string[]) => {
    markRoot();
    const from = direction.current || types.includes('nav-back') ? -24 : 24;
    return {
      enter: {
        opacity: [0, 1],
        transform: [`translateX(${from}px)`, 'none'],
        transition: { duration: 0.26, ease: ease.out },
      },
      exit: {
        opacity: [1, 0],
        transform: ['none', `translateX(${-from}px)`],
        transition: { duration: 0.16, ease: ease.leave },
      },
    };
  };
  const content = <div data-slot="page-transition" {...props}
    style={{viewTransitionClass: 'page-transition', ...props.style}}>
    <style href="page-transition" precedence="default">{CLIP}</style>
    {children}
  </div>;
  if (reduce) return content;
  return <AnimateView key={pageKey} enter={types => slide(types).enter}
    exit={types => slide(types).exit}>{content}</AnimateView>;
}

type PageTransitionSharedProps = React.ComponentProps<'div'> & {
  name: string;
};

function PageTransitionShared(props: PageTransitionSharedProps) {
  const reduce = useShouldReduceMotion();
  if (reduce) {
    const {name, ...rest} = props;
    return <div data-slot="page-transition-shared" {...rest}/>;
  }
  return <SharedMotion {...props}/>;
}

function SharedMotion({
  name,
  ref,
  ...props
}: PageTransitionSharedProps) {
  const localRef = React.useRef<HTMLDivElement>(null);
  React.useImperativeHandle(ref, () => localRef.current as HTMLDivElement);
  const fromRef = React.useRef<string | undefined>(undefined);

  React.useLayoutEffect(() => {
    if (!localRef.current) return;
    fromRef.current = radii.get(name);
    radii.set(name, getComputedStyle(localRef.current).borderRadius);
  });

  return (
    <AnimateView
      name={name}
      transition={SHARE}
      onAnimationStart={(_, type) => {
        if (type === 'share' && localRef.current)
          morphRadius(
            name,
            fromRef.current,
            getComputedStyle(localRef.current).borderRadius,
          );
      }}
    >
      <div
        ref={localRef}
        data-slot="page-transition-shared"
        {...props}
        style={{
          viewTransitionClass: 'page-transition-shared',
          ...props.style,
        }}
      />
    </AnimateView>
  );
}

export {
  PageTransition,
  PageTransitionShared,
  type PageTransitionProps,
  type PageTransitionSharedProps,
  type PageTransitionEffect,
};
