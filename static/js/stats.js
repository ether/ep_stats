'use strict';

// Etherpad attributes inserts to this reserved id when no real author made
// them: the default pad content written on pad creation, HTTP API
// setText/appendText/setHTML calls without an authorId, server-side imports.
// It is changeset bookkeeping rather than a contributor — core keeps it out
// of historicalAuthorData and listAuthorsOfPad — so counting its spans put
// the whole welcome text under an "Unknown Author" row on every fresh pad.
// See ether/etherpad#8044.
const SYSTEM_AUTHOR_ID = 'a.etherpad-system';
const isSystemAuthorClass =
    (spanClass) => exports.className2Author(spanClass) === SYSTEM_AUTHOR_ID;

// Sub-path import keeps the client bundle clean — the top-level
// `ep_plugin_helpers` index pulls in server-only modules.
const {padToggle} = require('ep_plugin_helpers/pad-toggle');

// Same config as the server-side instance — must agree on pluginName,
// settingId, l10nId, and defaultLabel so checkbox ids and clientVars line up.
const statsToggle = padToggle({
  pluginName: 'ep_stats',
  settingId: 'stats',
  l10nId: 'ep_stats.stats_entry.show_pad_and_author_stats',
  defaultLabel: 'Show Pad and Author stats',
  defaultEnabled: true,
});

// Re-export so the helper sees pad-wide broadcasts and refreshes our state
// when another user toggles the pad-wide checkbox.
exports.handleClientMessage_CLIENT_MESSAGE = statsToggle.handleClientMessage_CLIENT_MESSAGE;

const stats = {
  init: () => {
    stats.update();
  },
  show: () => {
    $('#stats').show();
    $('#stats').css('top', `${$('#editorcontainer').offset().top}px`);
    //    $('#options-stickychat').attr("checked","checked");
    stats.update();
  },
  hide: () => {
    $('#stats').hide();
  },
  update: () => {
    const text = $('iframe[name="ace_outer"]').contents().find('iframe')
        .contents().find('#innerdocbody').text();
    $('#length > .stats').html(text.replace(/\s/g, '').length);
    $('#lengthWhitespace > .stats').html(text.length);
    $('#wordCount > .stats').html(wordCount());
    $('#revCount > .stats').html(pad.getCollabRevisionNumber());
    // TODO cake doesnt update in real time
    $('#savedRevCount > .stats').html(clientVars.savedRevisions.length);
    $('#authorCount > .stats').html(
        Object.keys(clientVars.collab_client_vars.historicalAuthorData).length);
    $('#wordsContributed > .stats').empty().append(tb(stats.authors.numberOfWords()));
    $('#linesContributed > .stats').empty().append(tb(stats.authors.numberOfLines()));
    $('#linesAsOnlyContributor > .stats').empty().append(
        tb(stats.authors.numberOfLinesExclusive()));
    $('#numberOfCharsIncWS > .stats').empty().append(tb(stats.authors.numberOfChars()));
    $('#numberOfCharsExcWS > .stats').empty().append(tb(stats.authors.numberOfCharsExcWS()));
  },
};


const wordCount = () => {
  const arrayDelete = (arr, deleteValue) => {
    for (let i = 0; i < arr.length; i++) {
      if (arr[i] === deleteValue) {
        arr.splice(i, 1);
      }
    }
    return arr;
  };

  let totalCount = 0;
  const $padInner = $('iframe[name="ace_outer"]').contents().find('iframe').contents();
  $padInner.find('#innerdocbody').contents().each(function () {
    let lineCount = 0;
    $(this).contents().each(function () {
      let numberOf = $(this).text().split(' ');
      // dont include spaces or line breaks or other nastyness
      numberOf = arrayDelete(numberOf, '');
      if (numberOf.length) lineCount += numberOf.length;
    });
    totalCount += lineCount;
  });
  return totalCount;
};

stats.authors = {
  numberOfWords: () => {
    const results = {};
    // go through each word, does it have the class of this author?
    // output format.  John -- 6, Dave -- 9
    const $padInner = $('iframe[name="ace_outer"]').contents().find('iframe').contents();
    $padInner.find('#innerdocbody').contents().each(function () {
      $(this).contents().each(function () {
        const line = this;
        let classes = $(this).attr('class');
        if (classes) {
          classes = classes.split(' ');
          $.each(classes, (k, spanClass) => {
            if (spanClass.indexOf('author') !== -1) { // if an author class exists on this span
              if (isSystemAuthorClass(spanClass)) return; // nobody wrote it
              // how many words are in this string?
              const number = $(line).text().split(' ').length;
              if (!results[spanClass]) {
                results[spanClass] = number;
              } else {
                results[spanClass] += number;
              }
            }
          });
        }
      });
    });
    return results;
  },
  numberOfLines: () => {
    const results = {};
    // output format.  John -- 2, Dave -- 3
    const $padInner = $('iframe[name="ace_outer"]').contents().find('iframe').contents();
    $padInner.find('#innerdocbody').contents().each(function () {
      // each line
      $(this).contents().each(function () {
        // const line = this; // TODO: Why was this not used?
        let classes = $(this).attr('class');
        if (classes) {
          classes = classes.split(' ');
          $.each(classes, (k, spanClass) => {
            // if an author class exists on this span
            if (spanClass.indexOf('author') !== -1) {
              if (isSystemAuthorClass(spanClass)) return; // nobody wrote it
              // how many words are in this string?
              // const number = $(line).text().split(' ').length;
              // TODO: Why was this not used?
              if (!results[spanClass]) {
                results[spanClass] = 1;
              } else {
                results[spanClass] += 1;
              }
            }
          });
        }
      });
    });
    return results;
  },
  numberOfLinesExclusive: () => {
    const results = {};
    let lineCount = 1;
    // output format.  John -- 1, Dave -- 1
    const $padInner = $('iframe[name="ace_outer"]').contents().find('iframe').contents();
    $padInner.find('#innerdocbody').contents().each(function () {
      const line = {};
      $(this).contents().each(function () { // For SPAN!
        let classes = $(this).attr('class');
        if (classes) {
          classes = classes.split(' ');
          $.each(classes, (k, spanClass) => {
            if (spanClass.indexOf('author') !== -1) { // if an author class exists on this span
              if (isSystemAuthorClass(spanClass)) return; // nobody wrote it
              if (!line[lineCount]) {
                line[lineCount] = {};
                line[lineCount].author = spanClass; // first author!
              } else {
                delete line[lineCount];// already has an author so nuke!
              }
            }
          });
        }
        // End Span
      });
      const lineHasOneAuthor = (line[lineCount]);
      if (lineHasOneAuthor) {
        // add author to results obj
        const author = line[lineCount].author;
        results[author] = (results[author] + 1) || 1;
      }
      lineCount++;
      // End Line
    });
    return results;
  },
  numberOfChars: () => {
    const results = {};
    // output format.  John -- 6, Dave -- 9
    const $padInner = $('iframe[name="ace_outer"]').contents().find('iframe').contents();
    $padInner.find('#innerdocbody').contents().each(function () {
      $(this).contents().each(function () {
        let classes = $(this).attr('class');
        if (classes) {
          classes = classes.split(' ');
          const number = $(this).text().length;
          $.each(classes, (k, spanClass) => {
            // Author classes only. Spans routinely carry other classes too
            // (`url`, plus whatever plugins add); the old else branch counted
            // those as if they were authors, so a pad containing a link grew
            // an "Unknown Author" row here.
            if (spanClass.indexOf('author') === -1) return;
            if (isSystemAuthorClass(spanClass)) return; // nobody wrote it
            // Accumulate: an author usually holds several spans, and a plain
            // assignment kept only the last one's length.
            results[spanClass] = (results[spanClass] || 0) + number;
          });
        }
      });
    });
    return results;
  },
  numberOfCharsExcWS: () => {
    const results = {};
    // output format.  John -- 6, Dave -- 9
    const $padInner = $('iframe[name="ace_outer"]').contents().find('iframe').contents();
    $padInner.find('#innerdocbody').contents().each(function () {
      $(this).contents().each(function () {
        let classes = $(this).attr('class');
        if (classes) {
          classes = classes.split(' ');
          const number = $(this).text().replace(/\s/g, '').length; // get length without whitespace
          $.each(classes, (k, spanClass) => {
            // Author classes only. Spans routinely carry other classes too
            // (`url`, plus whatever plugins add); the old else branch counted
            // those as if they were authors, so a pad containing a link grew
            // an "Unknown Author" row here.
            if (spanClass.indexOf('author') === -1) return;
            if (isSystemAuthorClass(spanClass)) return; // nobody wrote it
            // Accumulate: an author usually holds several spans, and a plain
            // assignment kept only the last one's length.
            results[spanClass] = (results[spanClass] || 0) + number;
          });
        }
      });
    });
    return results;
  },
};

exports.postAceInit = (hook, context) => {
  statsToggle.init({
    onChange: (enabled) => {
      if (enabled) stats.show();
      else stats.hide();
    },
  });
};

exports.aceEditEvent = (hookName, event) => {
  // The helper keeps #options-stats in sync with the live toggle state,
  // so a DOM check is still the simplest read path on the hot path.
  if ($('#options-stats').is(':checked')) {
    if (event.callstack.docTextChanged && event.callstack.domClean) {
      stats.update();
    }
  }
};

exports.className2Author =
    (className) => className.substring(7).replace(/[a-y0-9]+|-|z.+?z/g, (cc) => {
      if (cc === '-') { return '.'; } else if (cc.charAt(0) === 'z') {
        return String.fromCharCode(Number(cc.slice(1, -1)));
      } else {
        return cc;
      }
    });

exports.getAuthorClassName =
    (author) => `ep_cursortrace-${author.replace(/[^a-y0-9]/g, (c) => {
      if (c === '.') return '-';
      return `z${c.charCodeAt(0)}z`;
    })}`;

// Turns a {authorClass: count} object into a table element. Author names are
// user-controlled (any visitor can pick one and it persists in the pad's author
// history), so the table is built with DOM text APIs rather than an HTML string,
// and the colour goes through the style API so it cannot leave the property.
const tb = (data) => {
  const table = document.createElement('table');
  for (const value of Object.keys(data)) {
    const row = table.insertRow();
    const colorCell = row.insertCell();
    colorCell.className = 'statsAuthorColor';
    colorCell.style.backgroundColor = String(authorColorFromClass(value));
    row.insertCell().textContent = `${authorNameFromClass(value)}:`;
    row.insertCell().textContent = String(data[value]);
  }
  return table;
};

// turn authorClass into authorID then authorname..
const authorNameFromClass = (authorClass) => {
  // get the authorID from the class..
  const authorId = exports.className2Author(authorClass);

  // It could always be me..
  const myAuthorId = pad.myUserInfo.userId;
  if (myAuthorId === authorId) {
    return 'Me';
  }

  // Not me, let's look up in the DOM
  let name = null;
  $('#otheruserstable > tbody > tr').each(function () {
    if (authorId === $(this).data('authorid')) {
      $(this).find('.usertdname').each(function () {
        name = $(this).text();
      });
    }
  });
  if (name) return name;

  // Else go historical
  const historical = clientVars.collab_client_vars.historicalAuthorData[authorId];
  return (historical && historical.name) || 'Unknown Author';
};

// turn authorClass into authorID then authorname..
const authorColorFromClass = (authorClass) => {
  // get the authorID from the class..
  const authorId = exports.className2Author(authorClass);

  // It could always be me..
  const myAuthorId = pad.myUserInfo.userId;
  if (myAuthorId === authorId) {
    return '#fff';
  }

  // Not me, let's look up in the DOM
  let color = null;
  $('#otheruserstable > tbody > tr').each(function () {
    if (authorId === $(this).data('authorid')) {
      $(this).find('.usertdswatch > div').each(function () {
        color = $(this).css('background-color');
      });
    }
  });
  if (color) return color;

  // Else go historical
  const historical = clientVars.collab_client_vars.historicalAuthorData[authorId];
  return (historical && historical.color) || '#fff';
};
