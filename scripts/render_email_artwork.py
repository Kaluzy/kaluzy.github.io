from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
out=Path("email-previews");out.mkdir(exist_ok=True)
F="/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
B="/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
def ft(n,b=False):return ImageFont.truetype(B if b else F,n)
def rgb(x):return tuple(bytes.fromhex(x))
sets=[
("les-delices.jpg","F8F2EA","A35B41","382C2B","F2E5D7","LES DÉLICES · FRENCH BAKERY",["A sweeter way","to order cakes."],["An elegant online storefront for signature cakes,","special occasions, and easy pickup inquiries."],"Explore the cake collection","Beautiful cakes · Simple inquiries · Mobile first","Your cake order, simplified",[("Browse cakes","Elegant category cards"),("Customize a cake","Size, flavor and occasion"),("Send an inquiry","Pickup details in one place")],"Request a custom cake"),
("total-rc.jpg","EFF4F1","257653","213E35","DDEDE3","TOTAL RC SOLUTIONS",["More clarity.","Better inquiries."],["Help customers choose the right service and","describe their project before requesting a quote."],"Request a project estimate","Landscaping · Painting · Cleanouts · More","Smart project intake",[("Choose a service","Match the right team"),("Describe the job","Photos and requirements"),("Request estimate","Easy follow-up for your team")],"Submit project details"),
("a-and-j.jpg","F9F2EB","A35437","372D28","F2E5DA","A&J RESTAURANT · ROCKVILLE",["Busy kitchen.","Smarter support."],["An AI-assisted experience for routine questions,","ordering guidance and peak-hour inquiries."],"Ask the dining assistant","Menu help · Hours · Ordering guidance","AI assistant concept",[("Customer asks","Can I order pickup?"),("Assistant helps","Answers common questions"),("Seamless handoff","Routes to online ordering")],"Continue to order online")]

# Phase 2 wave-B hosted email artwork (November 2026)
sets.extend([
("r-square-hvac.jpg","EAF4F7","146C89","163947","D5ECF3","R SQUARE · HVAC SERVICES",["The right service.","One clear request."],["Make it easier for homeowners and property managers","to reach the right team with useful details."],"Request HVAC help","Service triage · Better requests · Staff handoff","Guided service request",[("Select service","Repair, install or maintenance"),("Share key details","Property type and issue"),("Reach the team","A clearer next step")],"Send service request"),
("we-waterproofing.jpg","ECF7F5","248578","123D43","D7F0EA","WE WATERPROOFING",["A better start","for every leak."],["Help homeowners describe moisture symptoms and","share photos before requesting an assessment."],"Request an assessment","Basements · Foundations · Crawl spaces","Water-intrusion intake",[("Locate the issue","Basement or crawl space"),("Describe symptoms","Moisture, cracks and photos"),("Request assessment","Easy staff follow-up")],"Request inspection"),
("al-carbon.jpg","FBF0E7","AF5B2C","3E2D25","F4E1D0","AL CARBÓN · ROCKVILLE",["Let the wood fire","lead the way."],["Put signature wood-fired flavors front and center","while keeping direct ordering easy to find."],"Explore the menu","Wood-fire specialties · Menu · Direct ordering","Menu-first concept",[("Discover dishes","Wood-fired specialties"),("Browse by course","Quick visual menu"),("Order directly","Keep existing ordering")],"Order your favorites"),
("bethesda-dental-care.jpg","EEF7F8","24788B","173F4B","DBEDF0","BETHESDA DENTAL CARE",["A warmer hello","for new patients."],["Bring services, first-visit guidance and existing","appointment requests together in a clear flow."],"Explore new-patient info","Trusted care · Easy navigation · Mobile first","New-patient welcome",[("Get acquainted","Meet the team and services"),("Prepare to visit","Simple first-visit checklist"),("Ask for a time","Use existing booking flow")],"Request an appointment")
])

for (name,bg,accent,ink,pale,brand,headline,sub,cta,foot,panel,rows,panel_cta) in sets:
 im=Image.new("RGB",(1200,680),rgb(bg));d=ImageDraw.Draw(im)
 d.rounded_rectangle((43,36,1157,642),radius=23,fill="white")
 d.rounded_rectangle((43,36,1157,103),radius=23,fill=rgb(ink));d.rectangle((43,82,1157,103),fill=rgb(ink))
 for x,c in [(73,"#ee8276"),(94,"#ecc36d"),(115,"#7cc8aa")]:d.ellipse((x,60,x+12,72),fill=c)
 d.rounded_rectangle((154,54,728,84),radius=8,fill="white")
 d.text((172,60),"INDEPENDENT DESIGN CONCEPT · NOT A LIVE WEBSITE",font=ft(14,True),fill=rgb(ink))
 d.text((916,59),"CONCEPT PREVIEW",font=ft(14,True),fill="white")
 d.text((86,136),brand,font=ft(25,True),fill=rgb(ink))
 d.line((86,177,715,177),fill=rgb(pale),width=2)
 for i,line in enumerate(headline):d.text((86,214+i*59),line,font=ft(43,True),fill=rgb(ink))
 for i,line in enumerate(sub):d.text((89,370+i*33),line,font=ft(18),fill=rgb(ink))
 width=d.textbbox((0,0),cta,font=ft(17,True))[2]+44
 d.rounded_rectangle((88,460,88+width,503),radius=12,fill=rgb(accent))
 d.text((110,471),cta,font=ft(17,True),fill="white")
 d.text((88,553),"POSSIBLE CUSTOMER EXPERIENCE",font=ft(14,True),fill=rgb(accent))
 d.text((88,578),foot,font=ft(18),fill=rgb(ink))
 d.rounded_rectangle((749,146,1110,589),radius=21,fill=rgb(pale))
 d.rounded_rectangle((777,172,1085,217),radius=13,fill="white")
 d.text((798,186),panel,font=ft(18,True),fill=rgb(ink))
 for i,(head,tail) in enumerate(rows):
  y=239+i*90;d.rounded_rectangle((777,y,1084,y+76),radius=13,fill="white")
  d.ellipse((796,y+22,825,y+51),fill=rgb(accent))
  d.text((839,y+13),head,font=ft(17,True),fill=rgb(ink))
  d.text((839,y+43),tail,font=ft(14),fill=rgb(ink))
 d.rounded_rectangle((777,516,1084,561),radius=10,fill=rgb(ink))
 tw=d.textbbox((0,0),panel_cta,font=ft(16,True))[2]
 d.text((931-tw/2,529),panel_cta,font=ft(16,True),fill="white")
 im.save(out/name,format="JPEG",quality=91,optimize=True,progressive=True)

# TEMP OUTREACH PREVIEW TRANSFER START
import urllib.request
for _nm, _url in [
("r-square-hvac-website-sample.jpg","https://sdmntpreastus2.oaiusercontent.com/files/00000000-bcf4-81f6-a977-b0313eeeb6bc/raw?se=2026-11-23T00%3A40%3A06Z&sp=r&sv=2026-06-06&sr=b&scid=88100aa9-c4f4-5844-95b2-da7d0a500c38&skoid=dd316919-ffbf-4550-9c54-dfc99f412009&sktid=a48cca56-e6da-484e-a814-9c849652bcb3&skt=2026-11-22T02%3A42%3A21Z&ske=2026-11-23T02%3A42%3A21Z&sks=b&skv=2026-06-06&sig=IagpVa%2BWUvgk3mA8Z%2BRFFxnsPyzaJl2%2BP/1cPGN4lFI%3D"),
("we-waterproofing-website-sample.jpg","https://sdmntpreastus2.oaiusercontent.com/files/00000000-2858-81f6-8f72-da6bf6533a9f/raw?se=2026-11-23T00%3A40%3A06Z&sp=r&sv=2026-06-06&sr=b&scid=a985a817-160a-5f03-8781-6a35bed1dece&skoid=dd316919-ffbf-4550-9c54-dfc99f412009&sktid=a48cca56-e6da-484e-a814-9c849652bcb3&skt=2026-11-22T02%3A50%3A58Z&ske=2026-11-23T02%3A50%3A58Z&sks=b&skv=2026-06-06&sig=86/7uw41l7hJMwPudG9tHP6tauOrJf06tRKiEY7ILRI%3D"),
("al-carbon-website-sample.jpg","https://sdmntpreastus2.oaiusercontent.com/files/00000000-9a3c-81f6-aa86-88b9ee697ad1/raw?se=2026-11-23T00%3A40%3A06Z&sp=r&sv=2026-06-06&sr=b&scid=e9927954-2c97-59dd-ad94-c88f142f5169&skoid=dd316919-ffbf-4550-9c54-dfc99f412009&sktid=a48cca56-e6da-484e-a814-9c849652bcb3&skt=2026-11-22T12%3A13%3A17Z&ske=2026-11-23T12%3A13%3A17Z&sks=b&skv=2026-06-06&sig=hxn2jWGCblsQRloI3JDR%2BwLAPl8HwzKWQ/CqmygRWqQ%3D"),
("bethesda-dental-care-website-sample.jpg","https://sdmntpreastus2.oaiusercontent.com/files/00000000-e0c4-81f6-8e18-5a59a7ecdc9f/raw?se=2026-11-23T00%3A40%3A06Z&sp=r&sv=2026-06-06&sr=b&scid=5d8c06ff-bec4-5d07-81f4-58aa6ac0c26f&skoid=dd316919-ffbf-4550-9c54-dfc99f412009&sktid=a48cca56-e6da-484e-a814-9c849652bcb3&skt=2026-11-22T02%3A53%3A11Z&ske=2026-11-23T02%3A53%3A11Z&sks=b&skv=2026-06-06&sig=zR6kSzzKemM17KkYTIIaUL8UgZMtsEtxDbmHvl5mKu8%3D"),
]:
    try:
        urllib.request.urlretrieve(_url,out/_nm)
        print('PREVIEW_FILE_WRITTEN',_nm)
    except Exception as exc:
        print('PREVIEW_TRANSFER_FAILED',_nm,str(exc))
        raise
# TEMP OUTREACH PREVIEW TRANSFER END
