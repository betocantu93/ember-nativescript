// A slow transition's page until it's ready, and a page restored from history (a reload) whose model isn't loaded yet.
<template>
  <stackLayout class='loading'>
    <activityIndicator busy={{true}} />
    <label class='muted' text='Loading…' />
  </stackLayout>
</template>
