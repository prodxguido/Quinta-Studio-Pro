{
  "patcher": {
    "fileversion": 1,
    "appversion": {
      "major": 9,
      "minor": 1,
      "revision": 4,
      "architecture": "x64",
      "modernui": 1
    },
    "classnamespace": "box",
    "openinpresentation": 1,
    "default_fontname": "Arial",
    "default_fontsize": 12,
    "bgcolor": [
      0.055,
      0.067,
      0.075,
      1
    ],
    "rect": [
      100,
      100,
      1000,
      640
    ],
    "openrect": [
      0,
      0,
      820,
      169
    ],
    "devicewidth": 820,
    "title": "QUINTA MIDI",
    "description": "Progresiones, armonización de melodías y arreglos de bajo con tomas comparables",
    "boxes": [
      {
        "box": {
          "id": "compact",
          "maxclass": "jsui",
          "filename": "quinta-ui.js",
          "jsarguments": [
            1
          ],
          "numinlets": 1,
          "numoutlets": 1,
          "patching_rect": [
            0,
            0,
            820,
            169
          ],
          "presentation": 1,
          "presentation_rect": [
            0,
            0,
            820,
            169
          ],
          "border": 0
        }
      },
      {
        "box": {
          "id": "engine",
          "maxclass": "newobj",
          "text": "js quinta-device.js",
          "patching_rect": [
            230,
            240,
            170,
            22
          ],
          "varname": "quinta_state"
        }
      },
      {
        "box": {
          "id": "editor",
          "maxclass": "newobj",
          "text": "p QUINTA_Editor",
          "patching_rect": [
            600,
            240,
            150,
            22
          ],
          "patcher": {
            "fileversion": 1,
            "appversion": {
              "major": 9,
              "minor": 1,
              "revision": 4,
              "architecture": "x64",
              "modernui": 1
            },
            "classnamespace": "box",
            "openinpresentation": 1,
            "default_fontname": "Arial",
            "default_fontsize": 12,
            "bgcolor": [
              0.055,
              0.067,
              0.075,
              1
            ],
            "rect": [
              100,
              100,
              1120,
              700
            ],
            "openrect": [
              100,
              100,
              1120,
              700
            ],
            "title": "QUINTA MIDI · Harmony Studio",
            "enablehscroll": 0,
            "enablevscroll": 0,
            "toolbarvisible": 0,
            "boxes": [
              {
                "box": {
                  "id": "in",
                  "maxclass": "newobj",
                  "text": "inlet",
                  "patching_rect": [
                    20,
                    730,
                    40,
                    22
                  ]
                }
              },
              {
                "box": {
                  "id": "out",
                  "maxclass": "newobj",
                  "text": "outlet",
                  "patching_rect": [
                    250,
                    730,
                    40,
                    22
                  ]
                }
              },
              {
                "box": {
                  "id": "ui",
                  "maxclass": "jsui",
                  "filename": "quinta-ui.js",
                  "jsarguments": [
                    0
                  ],
                  "numinlets": 1,
                  "numoutlets": 1,
                  "patching_rect": [
                    0,
                    0,
                    1120,
                    700
                  ],
                  "presentation": 1,
                  "presentation_rect": [
                    0,
                    0,
                    1120,
                    700
                  ],
                  "border": 0
                }
              },
              {
                "box": {
                  "id": "this",
                  "maxclass": "newobj",
                  "text": "thispatcher",
                  "patching_rect": [
                    440,
                    730,
                    160,
                    22
                  ]
                }
              },
              {
                "box": {
                  "id": "load",
                  "maxclass": "newobj",
                  "text": "loadmess window flags nozoom nogrow, window exec",
                  "patching_rect": [
                    440,
                    770,
                    320,
                    22
                  ]
                }
              }
            ],
            "lines": [
              {
                "patchline": {
                  "source": [
                    "in",
                    0
                  ],
                  "destination": [
                    "ui",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "ui",
                    0
                  ],
                  "destination": [
                    "out",
                    0
                  ]
                }
              },
              {
                "patchline": {
                  "source": [
                    "load",
                    0
                  ],
                  "destination": [
                    "this",
                    0
                  ]
                }
              }
            ]
          }
        }
      },
      {
        "box": {
          "id": "pcontrol",
          "maxclass": "newobj",
          "text": "pcontrol",
          "patching_rect": [
            600,
            210,
            160,
            22
          ]
        }
      },
      {
        "box": {
          "id": "thisdevice",
          "maxclass": "newobj",
          "text": "live.thisdevice",
          "patching_rect": [
            20,
            200,
            160,
            22
          ]
        }
      },
      {
        "box": {
          "id": "init",
          "maxclass": "newobj",
          "text": "t b b",
          "patching_rect": [
            20,
            232,
            50,
            22
          ]
        }
      },
      {
        "box": {
          "id": "initmsg",
          "maxclass": "message",
          "text": "init",
          "patching_rect": [
            20,
            264,
            40,
            22
          ]
        }
      },
      {
        "box": {
          "id": "start",
          "maxclass": "message",
          "text": "1",
          "patching_rect": [
            90,
            264,
            30,
            22
          ]
        }
      },
      {
        "box": {
          "id": "clock",
          "maxclass": "newobj",
          "text": "metro 5",
          "patching_rect": [
            90,
            300,
            70,
            22
          ]
        }
      },
      {
        "box": {
          "id": "transport",
          "maxclass": "newobj",
          "text": "transport",
          "patching_rect": [
            90,
            335,
            90,
            22
          ]
        }
      },
      {
        "box": {
          "id": "ticks",
          "maxclass": "newobj",
          "text": "prepend ticks",
          "patching_rect": [
            200,
            370,
            160,
            22
          ]
        }
      },
      {
        "box": {
          "id": "play",
          "maxclass": "newobj",
          "text": "prepend transportstate",
          "patching_rect": [
            20,
            405,
            170,
            22
          ]
        }
      },
      {
        "box": {
          "id": "midiin",
          "maxclass": "newobj",
          "text": "midiin",
          "patching_rect": [
            470,
            330,
            60,
            22
          ]
        }
      },
      {
        "box": {
          "id": "gate",
          "maxclass": "newobj",
          "text": "gate",
          "patching_rect": [
            470,
            370,
            60,
            22
          ]
        }
      },
      {
        "box": {
          "id": "flush",
          "maxclass": "newobj",
          "text": "midiflush",
          "patching_rect": [
            470,
            410,
            80,
            22
          ]
        }
      },
      {
        "box": {
          "id": "midiout",
          "maxclass": "newobj",
          "text": "midiout",
          "patching_rect": [
            300,
            500,
            70,
            22
          ]
        }
      },
      {
        "box": {
          "id": "route",
          "maxclass": "newobj",
          "text": "route mode flush",
          "patching_rect": [
            630,
            345,
            160,
            22
          ]
        }
      },
      {
        "box": {
          "id": "flushbang",
          "maxclass": "newobj",
          "text": "t b",
          "patching_rect": [
            750,
            385,
            40,
            22
          ]
        }
      },
      {
        "box": {
          "id": "pattr",
          "maxclass": "newobj",
          "text": "pattr saved_state @bindto quinta_state",
          "patching_rect": [
            230,
            550,
            410,
            22
          ],
          "varname": "saved_state",
          "saved_object_attributes": {
            "parameter_enable": 1,
            "parameter_mappable": 0
          },
          "saved_attribute_attributes": {
            "valueof": {
              "parameter_longname": "QUINTA composition",
              "parameter_shortname": "Composition",
              "parameter_type": 3,
              "parameter_invisible": 1
            }
          }
        }
      }
    ],
    "lines": [
      {
        "patchline": {
          "source": [
            "compact",
            0
          ],
          "destination": [
            "engine",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "engine",
            1
          ],
          "destination": [
            "compact",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "engine",
            1
          ],
          "destination": [
            "editor",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "editor",
            0
          ],
          "destination": [
            "engine",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "engine",
            2
          ],
          "destination": [
            "pcontrol",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "pcontrol",
            0
          ],
          "destination": [
            "editor",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "thisdevice",
            0
          ],
          "destination": [
            "init",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "init",
            1
          ],
          "destination": [
            "initmsg",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "initmsg",
            0
          ],
          "destination": [
            "engine",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "init",
            0
          ],
          "destination": [
            "start",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "start",
            0
          ],
          "destination": [
            "clock",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "clock",
            0
          ],
          "destination": [
            "transport",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "transport",
            7
          ],
          "destination": [
            "ticks",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "ticks",
            0
          ],
          "destination": [
            "engine",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "transport",
            6
          ],
          "destination": [
            "play",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "play",
            0
          ],
          "destination": [
            "engine",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "engine",
            0
          ],
          "destination": [
            "midiout",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "midiin",
            0
          ],
          "destination": [
            "gate",
            1
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "gate",
            0
          ],
          "destination": [
            "flush",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "flush",
            0
          ],
          "destination": [
            "midiout",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "engine",
            3
          ],
          "destination": [
            "route",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "route",
            0
          ],
          "destination": [
            "gate",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "route",
            1
          ],
          "destination": [
            "flushbang",
            0
          ]
        }
      },
      {
        "patchline": {
          "source": [
            "flushbang",
            0
          ],
          "destination": [
            "flush",
            0
          ]
        }
      }
    ],
    "parameters": {
      "pattr": [
        "QUINTA composition",
        "Composition",
        0
      ]
    },
    "dependency_cache": [
      {
        "name": "quinta-engine.js",
        "type": "TEXT",
        "implicit": 1
      },
      {
        "name": "quinta-device.js",
        "type": "TEXT",
        "implicit": 1
      },
      {
        "name": "quinta-ui.js",
        "type": "TEXT",
        "implicit": 1
      }
    ]
  }
}
