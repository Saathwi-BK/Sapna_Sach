# Part 2 API (Build and Grow)

Generated from code. Do not edit by hand.

- Base path: `/api/build`. Signed-in routes need `Authorization: Bearer <accessToken>`.
- Success: `{ "data": ... }`. Failure: `{ "error": { "code", "message" } }`.
- Uploads: multipart form, file field `file`, max 8 MB.
- AI results have `aiGuess`, `label` and `sample`. Show the label and ask the user to confirm. `sample: true` means fake text.
- Run with `STUB_MODE=true` to get exactly the samples below, with no keys, database or sign-in. Stub mode does not check input.

## GET /languages

Supported languages

Access: none · Features: 1

Sample `data`:
```json
[{"code":"en","name":"English"},{"code":"hi","name":"हिन्दी"},{"code":"kn","name":"ಕನ್ನಡ"},{"code":"ta","name":"தமிழ்"},{"code":"te","name":"తెలుగు"},{"code":"ml","name":"മലയാളം"},{"code":"mr","name":"मराठी"},{"code":"bn","name":"বাংলা"},{"code":"gu","name":"ગુજરાતી"},{"code":"pa","name":"ਪੰਜਾਬੀ"}]
```

## PUT /me/language

Save language choice

Access: user · Features: 1, 64

Body:
```json
{"type":"object","properties":{"language":{"type":"string","enum":["en","hi","kn","ta","te","ml","mr","bn","gu","pa"]}},"required":["language"]}
```

Sample `data`:
```json
{"language":"kn"}
```

## POST /auth/otp/request

Send a 6-digit OTP (5 min; max 3 per 15 min per number)

Access: none · Features: 2, 50

Body:
```json
{"type":"object","properties":{"phone":{"type":"string"}},"required":["phone"]}
```

Sample `data`:
```json
{"sent":true,"expiresInSeconds":300}
```

## POST /auth/otp/verify

Verify OTP and sign in

Access: none · Features: 2, 50

Body:
```json
{"type":"object","properties":{"phone":{"type":"string"},"code":{"type":"string"}},"required":["phone","code"]}
```

Sample `data`:
```json
{"accessToken":"stub-access-token","refreshToken":"stub-refresh-token","expiresIn":3600,"user":{"id":"00000000-0000-4000-8000-000000000001","role":"user"}}
```

## POST /auth/refresh

Exchange a refresh token (single use)

Access: none · Features: 2

Body:
```json
{"type":"object","properties":{"refreshToken":{"type":"string","minLength":10,"maxLength":200}},"required":["refreshToken"]}
```

Sample `data`:
```json
{"accessToken":"stub-access-token","refreshToken":"stub-refresh-token","expiresIn":3600,"user":{"id":"00000000-0000-4000-8000-000000000001","role":"user"}}
```

## POST /auth/logout

Sign out everywhere (access token lasts up to 1 hour)

Access: user · Features: 2

Sample `data`:
```json
{"ok":true}
```

## POST /auth/google/link

Optional: link Google to a phone account

Access: user · Features: 2

Body:
```json
{"type":"object","properties":{"idToken":{"type":"string","maxLength":4000}},"required":["idToken"]}
```

Sample `data`:
```json
{"linked":true}
```

## POST /auth/google

Sign in with a linked Google account

Access: none · Features: 2

Body:
```json
{"type":"object","properties":{"idToken":{"type":"string","maxLength":4000}},"required":["idToken"]}
```

Sample `data`:
```json
{"accessToken":"stub-access-token","refreshToken":"stub-refresh-token","expiresIn":3600,"user":{"id":"00000000-0000-4000-8000-000000000001","role":"user"}}
```

## POST /auth/email/signup

Create an account with email and password (one account per email)

Access: none · Features: 2

Body:
```json
{"type":"object","properties":{"email":{"type":"string","maxLength":254,"format":"email"},"password":{"type":"string","minLength":8,"maxLength":128},"name":{"type":"string","minLength":1,"maxLength":80}},"required":["email","password"]}
```

Sample `data`:
```json
{"accessToken":"stub-access-token","refreshToken":"stub-refresh-token","expiresIn":3600,"user":{"id":"00000000-0000-4000-8000-000000000001","role":"user"}}
```

## POST /auth/email/signin

Sign in with email and password (5 wrong tries lock it for 10 minutes)

Access: none · Features: 2

Body:
```json
{"type":"object","properties":{"email":{"type":"string","maxLength":254,"format":"email"},"password":{"type":"string","maxLength":128}},"required":["email","password"]}
```

Sample `data`:
```json
{"accessToken":"stub-access-token","refreshToken":"stub-refresh-token","expiresIn":3600,"user":{"id":"00000000-0000-4000-8000-000000000001","role":"user"}}
```

## POST /me/email-login

Add email and password sign-in to my account (for phone or Google accounts)

Access: user · Features: 2

Body:
```json
{"type":"object","properties":{"email":{"type":"string","maxLength":254,"format":"email"},"password":{"type":"string","minLength":8,"maxLength":128}},"required":["email","password"]}
```

Sample `data`:
```json
{"ok":true}
```

## POST /me/password

Change my password (signs out other devices)

Access: user · Features: 2

Body:
```json
{"type":"object","properties":{"currentPassword":{"type":"string","maxLength":128},"newPassword":{"type":"string","minLength":8,"maxLength":128}},"required":["currentPassword","newPassword"]}
```

Sample `data`:
```json
{"ok":true}
```

## POST /me/phone

Add and verify a phone on my account (get the code from /auth/otp/request first)

Access: user · Features: 50

Body:
```json
{"type":"object","properties":{"phone":{"type":"string"},"code":{"type":"string"}},"required":["phone","code"]}
```

Sample `data`:
```json
{"phoneVerified":true}
```

## PUT /me/basics

Save my name and whether I sell, buy or both

Access: user · Features: 3, 67

Body:
```json
{"type":"object","properties":{"name":{"type":"string","minLength":1,"maxLength":80},"userType":{"type":"string","enum":["seller","buyer","both"]}},"required":["name","userType"]}
```

Sample `data`:
```json
{"name":"Lakshmi","userType":"seller"}
```

## GET /me

My account

Access: user · Features: 2, 50

Sample `data`:
```json
{"id":"00000000-0000-4000-8000-000000000001","email":"lakshmi@example.com","phone":"+919999999999","name":"Lakshmi","userType":"seller","language":"en","role":"user","phoneVerified":true}
```

## POST /me/consents

Record consent given or withdrawn

Access: user · Features: 70

Body:
```json
{"type":"object","properties":{"purpose":{"type":"string","maxLength":60},"granted":{"type":"boolean"}},"required":["purpose","granted"]}
```

Sample `data`:
```json
{"ok":true}
```

## DELETE /me

Delete my Part 2 account and data

Access: user · Features: 70

Body:
```json
{"type":"object","properties":{"confirm":{"type":"string","const":"DELETE"}},"required":["confirm"]}
```

Sample `data`:
```json
{"deleted":true}
```

## POST /profile/extract

Draft a skill profile from speech text (not saved)

Access: user · Features: 3

Body:
```json
{"type":"object","properties":{"text":{"type":"string","minLength":2,"maxLength":3000}},"required":["text"]}
```

Sample `data`:
```json
{"skills":["pickle making"],"work":"Home food","prices":[],"problems":[],"aiGuess":true,"label":"AI guess, please check","sample":true}
```

## PUT /profile

Save the confirmed skill profile

Access: user · Features: 3

Body:
```json
{"type":"object","properties":{"skills":{"maxItems":30,"type":"array","items":{"type":"string","maxLength":80}},"work":{"type":"string","maxLength":500},"prices":{"maxItems":50,"type":"array","items":{"type":"object","properties":{"name":{"type":"string","minLength":1,"maxLength":100},"price":{"anyOf":[{"type":"number","minimum":0},{"type":"null"}]}},"required":["name","price"]}},"problems":{"maxItems":20,"type":"array","items":{"type":"string","maxLength":300}}},"required":["skills","work","prices","problems"]}
```

Sample `data`:
```json
{"skills":["pickle making"],"work":"Home food","prices":[],"problems":[]}
```

## GET /profile

Get my skill profile

Access: user · Features: 3

Sample `data`:
```json
null
```

## PUT /business-profile

Save profile of an existing business

Access: user · Features: 63

Body:
```json
{"type":"object","properties":{"businessName":{"type":"string","minLength":2,"maxLength":80},"category":{"type":"string","minLength":2,"maxLength":40},"yearsRunning":{"type":"integer","minimum":0,"maximum":100},"about":{"type":"string","maxLength":1000}},"required":["businessName","category","yearsRunning","about"]}
```

Sample `data`:
```json
{"businessName":"Home Pickles","category":"food","yearsRunning":3,"about":""}
```

## GET /business-profile

Get business profile

Access: user · Features: 63

Sample `data`:
```json
null
```

## POST /shop/draft

Photo, voice or text to a shop draft (not saved)

Access: user · Features: 4, 63, 66

File: image/audio/video (optional)

Body:
```json
{"type":"object","properties":{"text":{"type":"string","maxLength":3000}}}
```

Sample `data`:
```json
{"name":"Home Pickles","category":"food","description":"Homemade pickles","items":[{"name":"Mango pickle 500g","price":150}],"confidence":"low","aiGuess":true,"label":"AI guess, please check","sample":true}
```

## POST /uploads/image

Upload a public shop photo (do not use for documents)

Access: user · Features: 4, 66

File: image (required)

Sample `data`:
```json
{"id":"00000000-0000-4000-8000-000000000003","url":"https://example.com/photo.jpg"}
```

## PUT /shop

Create or edit my shop (phone numbers are removed from public text)

Access: user · Features: 4

Body:
```json
{"type":"object","properties":{"name":{"type":"string","minLength":2,"maxLength":80},"category":{"type":"string","minLength":2,"maxLength":40},"description":{"default":"","type":"string","maxLength":1000},"languages":{"minItems":1,"maxItems":10,"type":"array","items":{"type":"string","enum":["en","hi","kn","ta","te","ml","mr","bn","gu","pa"]}},"status":{"default":"draft","type":"string","enum":["draft","published","paused"]}},"required":["name","category","languages"]}
```

Sample `data`:
```json
{"id":"00000000-0000-4000-8000-000000000002","ownerId":"00000000-0000-4000-8000-000000000001","name":"Home Pickles","category":"food","description":"Homemade pickles","languages":["en","kn"],"status":"published","createdAt":"2026-12-01T00:00:00.000Z","approxLat":12.975,"approxLng":77.595,"approxAreaName":"Jayanagar","verificationLevel":1,"badges":[]}
```

## GET /shop

Get my shop

Access: user · Features: 4

Sample `data`:
```json
{"id":"00000000-0000-4000-8000-000000000002","ownerId":"00000000-0000-4000-8000-000000000001","name":"Home Pickles","category":"food","description":"Homemade pickles","languages":["en","kn"],"status":"published","createdAt":"2026-12-01T00:00:00.000Z","approxLat":12.975,"approxLng":77.595,"approxAreaName":"Jayanagar","verificationLevel":1,"badges":[]}
```

## PUT /shop/location

Save exact location privately; share only the approximate area

Access: user · Features: 47

Body:
```json
{"type":"object","properties":{"lat":{"type":"number","minimum":-90,"maximum":90},"lng":{"type":"number","minimum":-180,"maximum":180},"areaName":{"type":"string","minLength":2,"maxLength":60}},"required":["lat","lng","areaName"]}
```

Sample `data`:
```json
{"approxLat":12.975,"approxLng":77.595,"approxAreaName":"Jayanagar"}
```

## POST /shop/listings

Add a listing with category and price

Access: user · Features: 4

Body:
```json
{"type":"object","properties":{"title":{"type":"string","minLength":1,"maxLength":100},"category":{"type":"string","maxLength":40},"price":{"anyOf":[{"type":"number","minimum":0},{"type":"null"}]},"photoUrl":{"type":"string","maxLength":500,"format":"uri"}},"required":["title","category","price"]}
```

Sample `data`:
```json
{"id":"00000000-0000-4000-8000-000000000004","data":{"title":"Mango pickle","category":"food","price":150}}
```

## GET /shop/listings

My listings

Access: user · Features: 4

Sample `data`:
```json
[]
```

## DELETE /shop/listings/:id

Remove a listing

Access: user · Features: 4

Sample `data`:
```json
{"ok":true}
```

## POST /brand-kit/generate

Suggest names, colours and story, with a template logo

Access: user · Features: 5

Body:
```json
{"type":"object","properties":{"about":{"type":"string","minLength":2,"maxLength":1000}},"required":["about"]}
```

Sample `data`:
```json
{"names":["Ghar Ka Swad"],"colours":["#8A2D1C","#F4B942","#2F6B3A"],"story":"Made at home.","logoSvg":"<svg/>","aiGuess":true,"label":"AI guess, please check","sample":true}
```

## PUT /brand-kit

Save the chosen brand kit and logo file

Access: user · Features: 5

Body:
```json
{"type":"object","properties":{"name":{"type":"string","minLength":2,"maxLength":60},"colours":{"minItems":3,"maxItems":3,"type":"array","items":{"type":"string"}},"story":{"type":"string","maxLength":2000}},"required":["name","colours","story"]}
```

Sample `data`:
```json
{"name":"Ghar Ka Swad","colours":["#8A2D1C","#F4B942","#2F6B3A"],"story":"","logoUrl":"https://example.com/logo.svg"}
```

## GET /brand-kit

Get my brand kit

Access: user · Features: 5

Sample `data`:
```json
null
```

## PUT /payment-details

Own UPI and delivery details. The app never handles money

Access: user · Features: 62, 71

Body:
```json
{"type":"object","properties":{"upiId":{"type":"string"},"showUpi":{"default":false,"type":"boolean"},"delivery":{"default":false,"type":"boolean"},"pickup":{"default":true,"type":"boolean"},"note":{"default":"","type":"string","maxLength":300}}}
```

Sample `data`:
```json
{"upiId":"name@bank","showUpi":false,"delivery":true,"pickup":true,"note":""}
```

## GET /payment-details

Get my UPI and delivery details

Access: user · Features: 62, 71

Sample `data`:
```json
null
```

## POST /shop/page/draft

Draft page text and services from my profile

Access: user · Features: 6

Sample `data`:
```json
{"headline":"Home Pickles","about":"Homemade pickles","services":[],"aiGuess":true,"label":"AI guess, please check","sample":true}
```

## PUT /shop/page

Publish page. Phone is shown only if showContact is true

Access: user · Features: 6, 70

Body:
```json
{"type":"object","properties":{"headline":{"type":"string","maxLength":100},"about":{"type":"string","maxLength":1500},"services":{"maxItems":50,"type":"array","items":{"type":"object","properties":{"name":{"type":"string","minLength":1,"maxLength":100},"price":{"anyOf":[{"type":"number","minimum":0},{"type":"null"}]}},"required":["name","price"]}},"showContact":{"default":false,"type":"boolean"}},"required":["headline","about","services"]}
```

Sample `data`:
```json
{"slug":"home-pickles-1a2b3c","url":"http://localhost:3000/s/home-pickles-1a2b3c"}
```

## GET /shop/page/stats

View count

Access: user · Features: 6

Sample `data`:
```json
{"slug":"home-pickles-1a2b3c","views":12}
```

## GET /public/shops/:slug

Public shop page (published shops only)

Access: none · Features: 6, 47, 62

Sample `data`:
```json
{"name":"Home Pickles","category":"food","headline":"Home Pickles","about":"","services":[],"photos":[],"areaName":"Jayanagar","badges":[],"contact":null,"payment":{"upiId":null,"delivery":true,"pickup":true,"note":""}}
```

## POST /quiz

Quiz answers to 3 ranked ideas

Access: user · Features: 7

Body:
```json
{"type":"object","properties":{"skills":{"minItems":1,"maxItems":20,"type":"array","items":{"type":"string","maxLength":80}},"budgetInr":{"type":"number","minimum":0},"hoursPerWeek":{"type":"number","minimum":1,"maximum":100},"city":{"type":"string","minLength":2,"maxLength":60}},"required":["skills","budgetInr","hoursPerWeek","city"]}
```

Sample `data`:
```json
{"ideas":[{"title":"Home pickles","why":"Matches cooking skill","startCostEstimate":3000,"guesses":["Demand not checked"]}],"aiGuess":true,"label":"AI guess, please check","sample":true}
```

## GET /quiz/history

Past quiz results

Access: user · Features: 7

Sample `data`:
```json
[]
```

## GET /trusted-sources

Admin-checked sites and schemes with last-checked date

Access: none · Features: 49

Sample `data`:
```json
[{"id":"00000000-0000-4000-8000-000000000005","kind":"site","title":"myScheme","url":"https://www.myscheme.gov.in","description":"","tags":["scheme"],"last_checked_at":"2026-12-01T00:00:00.000Z"}]
```

## GET /admin/trusted-sources

All entries including inactive ones

Access: admin · Features: 49

Sample `data`:
```json
[]
```

## PUT /admin/trusted-sources

Add or edit an entry (by URL). Resets the check date

Access: admin · Features: 49

Body:
```json
{"type":"object","properties":{"kind":{"type":"string","enum":["site","scheme","licence"]},"title":{"type":"string","minLength":2,"maxLength":150},"url":{"type":"string","maxLength":500,"format":"starts_with"},"description":{"default":"","type":"string","maxLength":500},"tags":{"default":[],"maxItems":10,"type":"array","items":{"type":"string","maxLength":30}},"active":{"default":false,"type":"boolean"}},"required":["kind","title","url"]}
```

Sample `data`:
```json
{"ok":true}
```

## POST /admin/trusted-sources/:id/check

Admin confirms they checked it; also tests that the link opens

Access: admin · Features: 49

Body:
```json
{"type":"object","properties":{"confirmedByAdmin":{"type":"boolean","const":true},"active":{"type":"boolean"}},"required":["confirmedByAdmin","active"]}
```

Sample `data`:
```json
{"linkOpens":true}
```

## POST /start-plan

Personal plan using only trusted sources; creates the checklist

Access: user · Features: 9, 10

Body:
```json
{"type":"object","properties":{"idea":{"type":"string","minLength":2,"maxLength":200},"budgetInr":{"type":"number","minimum":0},"city":{"type":"string","maxLength":60}},"required":["idea","budgetInr","city"]}
```

Sample `data`:
```json
{"costs":[{"item":"Jars","estimate":500}],"licences":[],"checklist":[{"day":1,"title":"List your products"}],"sources":[],"costsAreEstimates":true,"aiGuess":true,"label":"AI guess, please check","sample":true}
```

## GET /start-plan

My latest plan

Access: user · Features: 9

Sample `data`:
```json
null
```

## GET /progress

Checklist and percent done

Access: user · Features: 10

Sample `data`:
```json
{"percent":33,"steps":[{"key":"step-1","title":"List your products","status":"done","remindAt":null}]}
```

## PATCH /progress/:key

Update a step or set a reminder

Access: user · Features: 10

Body:
```json
{"type":"object","properties":{"status":{"type":"string","enum":["todo","doing","done"]},"remindAt":{"anyOf":[{"type":"string","format":"date-time"},{"type":"null"}]}},"required":["status"]}
```

Sample `data`:
```json
{"ok":true}
```

## GET /next-step

The ONE next thing to do

Access: user · Features: 10, 67

Sample `data`:
```json
{"stepKey":"step-2","title":"Work out your price","reason":"It is next","aiGuess":true,"label":"AI guess, please check","sample":true}
```

## POST /lessons

Get a short lesson (cached per topic and language)

Access: user · Features: 11

Body:
```json
{"type":"object","properties":{"topic":{"type":"string","enum":["pricing","photos","customers","safety","records","packaging"]}},"required":["topic"]}
```

Sample `data`:
```json
{"id":"00000000-0000-4000-8000-000000000006","title":"Pricing","body":"Write down every cost.","aiGuess":true,"label":"AI guess, please check","sample":true}
```

## POST /lessons/:id/complete

Mark lesson done (audio: POST /speech/speak)

Access: user · Features: 11

Sample `data`:
```json
{"ok":true}
```

## GET /lessons/completed

Completed lesson ids

Access: user · Features: 11

Sample `data`:
```json
[]
```

## PUT /mentors/me

Offer to be a mentor (needs admin verification)

Access: user · Features: 12

Body:
```json
{"type":"object","properties":{"name":{"type":"string","minLength":2,"maxLength":80},"skills":{"minItems":1,"maxItems":20,"type":"array","items":{"type":"string","maxLength":60}},"languages":{"minItems":1,"maxItems":10,"type":"array","items":{"type":"string","maxLength":5}},"bio":{"default":"","type":"string","maxLength":600}},"required":["name","skills","languages"]}
```

Sample `data`:
```json
{"verified":false}
```

## GET /admin/mentors

Mentors waiting for review

Access: admin · Features: 12

Sample `data`:
```json
[]
```

## POST /admin/mentors/:id

Verify or unverify a mentor

Access: admin · Features: 12

Body:
```json
{"type":"object","properties":{"verified":{"type":"boolean"}},"required":["verified"]}
```

Sample `data`:
```json
{"ok":true}
```

## GET /mentors/matches

Up to 3 verified mentors by skill and language

Access: user · Features: 12

Sample `data`:
```json
[{"id":"00000000-0000-4000-8000-000000000007","name":"Lakshmi","skills":["food"],"languages":["kn"],"bio":"","score":3}]
```

## POST /mentors/:id/requests

Request or book a mentor

Access: user · Features: 12

Body:
```json
{"type":"object","properties":{"message":{"type":"string","minLength":2,"maxLength":500},"preferredTime":{"type":"string","format":"date-time"}},"required":["message"]}
```

Sample `data`:
```json
{"id":"00000000-0000-4000-8000-000000000008","status":"pending"}
```

## GET /mentor-requests

Requests I sent or received

Access: user · Features: 12

Sample `data`:
```json
[]
```

## PATCH /mentor-requests/:id

Mentor accepts or declines

Access: user · Features: 12

Body:
```json
{"type":"object","properties":{"status":{"type":"string","enum":["accepted","declined"]}},"required":["status"]}
```

Sample `data`:
```json
{"ok":true}
```

## GET /mentor-requests/:id/messages

Read mentor chat (poll)

Access: user · Features: 12

Sample `data`:
```json
[]
```

## POST /mentor-requests/:id/messages

Send a mentor chat message

Access: user · Features: 12

Body:
```json
{"type":"object","properties":{"body":{"type":"string","minLength":1,"maxLength":1000}},"required":["body"]}
```

Sample `data`:
```json
{"ok":true}
```

## POST /ads

Ad text plus a template poster (SVG); saved as draft

Access: user · Features: 13

Body:
```json
{"type":"object","properties":{"product":{"type":"string","minLength":2,"maxLength":200},"price":{"type":"number","minimum":0},"offer":{"type":"string","maxLength":200},"festival":{"type":"string","maxLength":60},"style":{"default":"bold","type":"string","enum":["bold","light"]}},"required":["product"]}
```

Sample `data`:
```json
{"id":"00000000-0000-4000-8000-000000000009","posterUrl":"https://example.com/poster.svg","posterHeadline":"Fresh Pickles","posterText":"","caption":"","whatsappText":"","reelScript":"","festivalOffer":"","aiGuess":true,"label":"AI guess, please check","sample":true}
```

## GET /ads

My saved ads

Access: user · Features: 13

Sample `data`:
```json
[]
```

## GET /festivals

Upcoming festivals and seasons (admin-entered dates)

Access: user · Features: 14

Sample `data`:
```json
[{"id":"00000000-0000-4000-8000-000000000011","name":"Sample festival","date":"2027-01-15","categories":["food"]}]
```

## PUT /admin/festivals

Add or edit a festival date

Access: admin · Features: 14

Body:
```json
{"type":"object","properties":{"name":{"type":"string","minLength":2,"maxLength":80},"date":{"type":"string","format":"date"},"categories":{"default":[],"maxItems":20,"type":"array","items":{"type":"string","maxLength":40}}},"required":["name","date"]}
```

Sample `data`:
```json
{"ok":true}
```

## POST /festivals/:id/offers

Offer ideas for this festival and my business

Access: user · Features: 14

Sample `data`:
```json
{"offers":["Gift pack"],"aiGuess":true,"label":"AI guess, please check","sample":true}
```

## POST /festivals/:id/remind

Remind me N days before

Access: user · Features: 14

Body:
```json
{"type":"object","properties":{"daysBefore":{"type":"integer","minimum":1,"maximum":60}},"required":["daysBefore"]}
```

Sample `data`:
```json
{"ok":true}
```

## GET /notifications

In-app notifications (also sent as Web Push if the browser subscribed)

Access: user · Features: 10, 14, 34

Sample `data`:
```json
[]
```

## POST /notifications/read

Mark all read

Access: user · Features: 10, 14, 34

Sample `data`:
```json
{"ok":true}
```

## GET /social/guides

Setup steps per platform and my ticks

Access: user · Features: 15

Sample `data`:
```json
{"guides":{"whatsapp_business":[{"key":"s1","text":"Install WhatsApp Business"},{"key":"s2","text":"Register your business number"},{"key":"s3","text":"Add name and category"},{"key":"s4","text":"Paste your description"},{"key":"s5","text":"Add your products"}],"instagram":[{"key":"s1","text":"Create an account"},{"key":"s2","text":"Switch to a professional account"},{"key":"s3","text":"Paste your bio"},{"key":"s4","text":"Add a profile photo"},{"key":"s5","text":"Post your first product"}],"facebook":[{"key":"s1","text":"Create a Page"},{"key":"s2","text":"Choose a category"},{"key":"s3","text":"Paste your About text"},{"key":"s4","text":"Add photos"},{"key":"s5","text":"Publish your first post"}],"google_business":[{"key":"s1","text":"Open Google Business Profile"},{"key":"s2","text":"Add your business name"},{"key":"s3","text":"Choose service area (do not show home address)"},{"key":"s4","text":"Complete Google verification"},{"key":"s5","text":"Add photos and hours"}]},"done":{}}
```

## PUT /social/guides/:platform

Save finished steps

Access: user · Features: 15

Body:
```json
{"type":"object","properties":{"done":{"maxItems":10,"type":"array","items":{"type":"string","maxLength":5}}},"required":["done"]}
```

Sample `data`:
```json
{"ok":true}
```

## POST /social/text

Pre-filled profile text with copy fields

Access: user · Features: 15

Body:
```json
{"type":"object","properties":{"platform":{"type":"string","enum":["whatsapp_business","instagram","facebook","google_business"]}},"required":["platform"]}
```

Sample `data`:
```json
{"displayName":"Home Pickles","bio":"","about":"","aiGuess":true,"label":"AI guess, please check","sample":true}
```

## POST /social/posts

Phase 2: draft a post for a date (owner approves, then shares when reminded)

Access: user · Features: 16

Body:
```json
{"type":"object","properties":{"platform":{"type":"string","enum":["whatsapp_business","instagram","facebook","google_business"]},"topic":{"type":"string","minLength":2,"maxLength":300},"scheduledAt":{"type":"string","format":"date-time"}},"required":["platform","topic","scheduledAt"]}
```

Sample `data`:
```json
{"id":"00000000-0000-4000-8000-000000000012","data":{"status":"draft"}}
```

## GET /social/posts

Phase 2: my post queue

Access: user · Features: 16

Sample `data`:
```json
[]
```

## POST /social/posts/:id/approve

Approve: at the scheduled time the owner gets a reminder and shares in one tap. Nothing is auto-posted

Access: user · Features: 16

Sample `data`:
```json
{"status":"approved","willAutoPost":false,"remindAt":"2099-01-01T10:00:00.000Z"}
```

## GET /social/posts/:id/share

Text and links to share an approved post in one tap (use the phone share sheet for photos)

Access: user · Features: 16

Sample `data`:
```json
{"platform":"instagram","text":"Taste of home.","whatsappUrl":"https://wa.me/?text=Taste%20of%20home.","steps":["Tap Share","Choose Instagram","Paste the text"]}
```

## POST /social/posts/:id/shared

Owner says they posted it

Access: user · Features: 16

Sample `data`:
```json
{"status":"shared"}
```

## POST /assistant/chat

Business helper; reads my data and the trusted list

Access: user · Features: 30

Body:
```json
{"type":"object","properties":{"message":{"type":"string","minLength":1,"maxLength":2000}},"required":["message"]}
```

Sample `data`:
```json
{"answer":"Start with your costs.","nextStep":"Open the cost calculator","aiGuess":true,"label":"AI guess, please check","sample":true}
```

## GET /assistant/history

Chat history

Access: user · Features: 30

Sample `data`:
```json
[]
```

## POST /cost-calculator

Exact arithmetic; AI only explains it

Access: user · Features: 32

Body:
```json
{"type":"object","properties":{"product":{"type":"string","minLength":1,"maxLength":100},"materials":{"minItems":1,"maxItems":50,"type":"array","items":{"type":"object","properties":{"name":{"type":"string","maxLength":80},"cost":{"type":"number","minimum":0}},"required":["name","cost"]}},"labourHours":{"type":"number","minimum":0},"hourlyRate":{"type":"number","minimum":0},"otherCosts":{"default":0,"type":"number","minimum":0},"units":{"type":"integer","exclusiveMinimum":0,"maximum":9007199254740991},"marginPercent":{"type":"number","minimum":0,"maximum":500},"explain":{"default":false,"type":"boolean"}},"required":["product","materials","labourHours","hourlyRate","units","marginPercent"]}
```

Sample `data`:
```json
{"materials":500,"labour":200,"totalCost":700,"costPerUnit":70,"suggestedPricePerUnit":91,"explanation":null}
```

## GET /cost-calculator/history

Saved calculations

Access: user · Features: 32

Sample `data`:
```json
[]
```

## GET /health-score

Score out of 100 from fixed rules, with its parts

Access: user · Features: 33

Sample `data`:
```json
{"score":55,"colour":"yellow","parts":[{"key":"profile","points":30,"max":40}],"hasActivityData":false}
```

## POST /coach/tips

Explain the score and make 1-2 weekly goals

Access: user · Features: 33, 34, 67

Sample `data`:
```json
{"explanation":"Add photos.","tips":[{"tip":"Add photos","goal":"Add 3 photos"}],"aiGuess":true,"label":"AI guess, please check","sample":true}
```

## GET /coach/goals

My goals

Access: user · Features: 34

Sample `data`:
```json
[]
```

## PATCH /coach/goals/:id

Tick a goal

Access: user · Features: 34

Body:
```json
{"type":"object","properties":{"done":{"type":"boolean"}},"required":["done"]}
```

Sample `data`:
```json
{"ok":true}
```

## PUT /coach/weekly

Turn the weekly coach reminder on or off

Access: user · Features: 34

Body:
```json
{"type":"object","properties":{"enabled":{"type":"boolean"}},"required":["enabled"]}
```

Sample `data`:
```json
{"enabled":true}
```

## GET /verification

My badges and verification requests

Access: user · Features: 39, 50

Sample `data`:
```json
{"verificationLevel":1,"badges":[{"type":"phone","label":"Phone number verified","verifiedAt":"2026-12-01T00:00:00.000Z"}],"requests":[]}
```

## POST /verification/live-work/challenge

Get a code to show or write in the live photo (10 min)

Access: user · Features: 51

Sample `data`:
```json
{"code":"4821","expiresInSeconds":600}
```

## POST /verification/live-work

Upload in-app camera proof; goes to human review

Access: user · Features: 51

File: image/video (required)

Body:
```json
{"type":"object","properties":{"code":{"type":"string","maxLength":10},"claimedWork":{"type":"string","minLength":2,"maxLength":300}},"required":["code","claimedWork"]}
```

Sample `data`:
```json
{"id":"00000000-0000-4000-8000-000000000010","status":"pending","message":"A person will review this"}
```

## POST /verification/business/read

OCR a GST/Udyam/FSSAI/licence photo into a draft (not saved)

Access: user · Features: 52

File: image/pdf (required)

Body:
```json
{"type":"object","properties":{"docType":{"type":"string","enum":["gst","udyam","fssai","licence"]}},"required":["docType"]}
```

Sample `data`:
```json
{"registrationNumber":"SAMPLE-123","businessName":"Home Pickles","validUntil":null,"aiGuess":true,"label":"AI guess, please check","sample":true,"numberCheck":{"checked":false,"valid":true,"normalised":"SAMPLE-123","reason":"Sample"}}
```

## POST /verification/business/check-number

Free offline format check (GST also checks its last digit). Does not prove registration

Access: user · Features: 52

Body:
```json
{"type":"object","properties":{"docType":{"type":"string","enum":["gst","udyam","fssai","licence"]},"registrationNumber":{"type":"string","minLength":1,"maxLength":40}},"required":["docType","registrationNumber"]}
```

Sample `data`:
```json
{"checked":true,"valid":true,"normalised":"27AAPFU0939F1ZV","reason":"Format and check digit are correct"}
```

## POST /verification/business

Submit confirmed details and document for review

Access: user · Features: 52

File: image/pdf (required)

Body:
```json
{"type":"object","properties":{"docType":{"type":"string","enum":["gst","udyam","fssai","licence"]},"registrationNumber":{"type":"string","minLength":4,"maxLength":40},"businessName":{"type":"string","minLength":2,"maxLength":120}},"required":["docType","registrationNumber","businessName"]}
```

Sample `data`:
```json
{"id":"00000000-0000-4000-8000-000000000010","status":"pending","message":"A person will review this"}
```

## POST /verification/id

Optional ID check. Returns 503 until a licensed provider is added

Access: user · Features: 53

Body:
```json
{"type":"object","properties":{"consent":{"type":"boolean","const":true}},"required":["consent"]}
```

Sample `data`:
```json
{"available":false,"message":"ID check is not available yet"}
```

## GET /admin/verifications

Review queue with short-lived file links

Access: admin · Features: 39, 51, 52

Sample `data`:
```json
[]
```

## POST /admin/verifications/:id

Approve or reject

Access: admin · Features: 39, 51, 52

Body:
```json
{"type":"object","properties":{"approve":{"type":"boolean"}},"required":["approve"]}
```

Sample `data`:
```json
{"verificationLevel":2,"badges":[]}
```

## POST /speech/transcribe

Speech to text for ALL voice input (audio is not stored)

Access: user · Features: 3, 64, 66

File: audio/video (required)

Body:
```json
{"type":"object","properties":{"language":{"type":"string","enum":["en","hi","kn","ta","te","ml","mr","bn","gu","pa"]}}}
```

Sample `data`:
```json
{"text":"I make pickles at home.","language":"en","aiGuess":true,"label":"AI guess, please check","sample":true}
```

## POST /speech/speak

Text to speech for read aloud (base64 audio)

Access: user · Features: 11, 64

Body:
```json
{"type":"object","properties":{"text":{"type":"string","minLength":1,"maxLength":3000}},"required":["text"]}
```

Sample `data`:
```json
{"mime":"audio/wav","audioBase64":"","sample":true}
```

## GET /ui-texts/:language

Stored UI strings

Access: none · Features: 64

Sample `data`:
```json
{"home.title":"Home"}
```

## PUT /admin/ui-texts/:language

Save UI strings

Access: admin · Features: 64

Body:
```json
{"type":"object","properties":{"texts":{"type":"object","propertyNames":{"type":"string"},"additionalProperties":{"type":"string","maxLength":1000}}},"required":["texts"]}
```

Sample `data`:
```json
{"saved":1}
```

## POST /admin/ui-texts/:language/translate

Fill missing strings using Part 3 POST /api/trade/deal/translate

Access: admin · Features: 64

Sample `data`:
```json
{"saved":10}
```

## POST /stories/draft

Draft a spotlight story from my own words (needs consent)

Access: user · Features: 41

Body:
```json
{"type":"object","properties":{"text":{"type":"string","minLength":10,"maxLength":3000},"consentToDraft":{"type":"boolean","const":true}},"required":["text","consentToDraft"]}
```

Sample `data`:
```json
{"title":"My journey","story":"","aiGuess":true,"label":"AI guess, please check","sample":true}
```

## POST /stories

Submit story for approval (needs consent to publish)

Access: user · Features: 41

Body:
```json
{"type":"object","properties":{"title":{"type":"string","minLength":2,"maxLength":100},"body":{"type":"string","minLength":10,"maxLength":3000},"consentToPublish":{"type":"boolean","const":true}},"required":["title","body","consentToPublish"]}
```

Sample `data`:
```json
{"id":"00000000-0000-4000-8000-000000000013","approved":false}
```

## DELETE /stories/:id

Withdraw my story

Access: user · Features: 41, 70

Sample `data`:
```json
{"ok":true}
```

## GET /spotlight

Approved stories

Access: none · Features: 41

Sample `data`:
```json
[]
```

## GET /admin/stories

Stories waiting for approval

Access: admin · Features: 41

Sample `data`:
```json
[]
```

## POST /admin/stories/:id

Approve or hide a story

Access: admin · Features: 41

Body:
```json
{"type":"object","properties":{"approved":{"type":"boolean"}},"required":["approved"]}
```

Sample `data`:
```json
{"ok":true}
```

## GET /push/public-key

VAPID public key for PushManager.subscribe (null = push is off)

Access: none · Features: 10, 14, 34

Sample `data`:
```json
{"enabled":false,"publicKey":null}
```

## POST /push/subscribe

Save this browser's push subscription (send PushSubscription.toJSON())

Access: user · Features: 10, 14, 34, 70

Body:
```json
{"type":"object","properties":{"endpoint":{"type":"string","maxLength":1000,"format":"uri"},"keys":{"type":"object","properties":{"p256dh":{"type":"string","minLength":10,"maxLength":200},"auth":{"type":"string","minLength":8,"maxLength":100}},"required":["p256dh","auth"]}},"required":["endpoint","keys"]}
```

Sample `data`:
```json
{"ok":true}
```

## DELETE /push/subscribe

Stop push on this browser

Access: user · Features: 10, 14, 34, 70

Body:
```json
{"type":"object","properties":{"endpoint":{"type":"string","maxLength":1000}},"required":["endpoint"]}
```

Sample `data`:
```json
{"ok":true}
```

## GET /admin/ai-usage

Paid AI calls in the last 24 hours against the daily limits

Access: admin · Features: 69

Sample `data`:
```json
{"last24h":12,"failed":1,"limitTotal":1500,"limitPerUser":40,"byAction":[{"action":"generateAd","n":5}]}
```

## GET /me/setup

Profile setup steps, which are done, and the ONE next step

Access: user · Features: 67

Sample `data`:
```json
{"steps":[{"key":"language","title":"Pick your language","optional":false,"api":"PUT /me/language","done":true,"skipped":false},{"key":"basics","title":"Your name and whether you sell or buy","optional":false,"api":"PUT /me/basics","done":true,"skipped":false},{"key":"skills","title":"Tell us your skill","optional":true,"api":"POST /profile/extract then PUT /profile","done":false,"skipped":false},{"key":"shop","title":"Make your shop","optional":false,"api":"POST /shop/draft then PUT /shop","done":false,"skipped":false},{"key":"area","title":"Your area (only the approximate area is shown)","optional":true,"api":"PUT /shop/location","done":false,"skipped":false},{"key":"payment","title":"UPI and delivery details","optional":true,"api":"PUT /payment-details","done":false,"skipped":false},{"key":"phone","title":"Verify your phone number","optional":true,"api":"POST /auth/otp/request then POST /me/phone","done":false,"skipped":false},{"key":"verification","title":"Show your work to get a badge","optional":true,"api":"POST /verification/live-work","done":false,"skipped":false}],"nextStep":"skills","percent":25,"complete":false}
```

## PUT /me/setup/:step

Skip an optional step for now, or bring it back

Access: user · Features: 67

Body:
```json
{"type":"object","properties":{"skipped":{"type":"boolean"}},"required":["skipped"]}
```

Sample `data`:
```json
{"steps":[{"key":"language","title":"Pick your language","optional":false,"api":"PUT /me/language","done":true,"skipped":false},{"key":"basics","title":"Your name and whether you sell or buy","optional":false,"api":"PUT /me/basics","done":true,"skipped":false},{"key":"skills","title":"Tell us your skill","optional":true,"api":"POST /profile/extract then PUT /profile","done":false,"skipped":false},{"key":"shop","title":"Make your shop","optional":false,"api":"POST /shop/draft then PUT /shop","done":false,"skipped":false},{"key":"area","title":"Your area (only the approximate area is shown)","optional":true,"api":"PUT /shop/location","done":false,"skipped":false},{"key":"payment","title":"UPI and delivery details","optional":true,"api":"PUT /payment-details","done":false,"skipped":false},{"key":"phone","title":"Verify your phone number","optional":true,"api":"POST /auth/otp/request then POST /me/phone","done":false,"skipped":false},{"key":"verification","title":"Show your work to get a badge","optional":true,"api":"POST /verification/live-work","done":false,"skipped":false}],"nextStep":"skills","percent":25,"complete":false}
```

## GET /today

Seller Today card: at most 3 small tasks, each with the screen to open

Access: user · Features: 10, 14, 33, 34, 67

Sample `data`:
```json
{"tasks":[{"key":"festival-offer","route":"/me/ads/festival","title":"Make your Pongal offer poster","done":false},{"key":"add-photo","route":"/me/shop","title":"Add a photo of your best item","done":false},{"key":"share-qr","route":"/me/share","title":"Share your shop card on WhatsApp","done":false}]}
```
