// A page restored from history (a reload) whose model isn't loaded yet.
<template>
  <stackLayout class='loading'>
    <activityIndicator busy={{true}} />
    <label class='muted' text='Loading…' />
  </stackLayout>
</template>
