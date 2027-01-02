// What everything in the garden is, in the shops. Each is one product on a New Zealand retailer's public list; the price beside it was read on 2 January 2027 and is
// only used until today's has been fetched (functions/api/plant-prices.js). In cents.
export const READ='2027-01-02'
const G='Greenleaf Nurseries',I='ITM Stratford'
export const stock={
 fern:{name:"Prickly shield fern",pot:"10/150",id:995177781,sku:"polv",cents:2295,from:G,match:"polystichum vestitum",url:"https://www.greenleafnurseries.co.nz/shop/uncategorized/995151895/"},
 rengarenga:{name:"Rengarenga",pot:"pot",id:4462,sku:"arttpP",cents:995,from:G,match:"arthropodium te puna",url:"https://www.greenleafnurseries.co.nz/shop/deciduous/arthropodiumtepunarengarengalily-tube/"},
 coprosma:{name:"Coprosma groundcover",pot:"pot",id:4090,sku:"coppoT",cents:895,from:G,match:"coprosma prostrata",url:"https://www.greenleafnurseries.co.nz/shop/native-trees-and-shrubs/shrubs-2/coprosmaprostrata-tube/"},
 forget:{name:"Chatham Island forget-me-not",pot:"PB5",id:3495,sku:"myoho",cents:3495,from:G,match:"myosotidium hortensia",url:"https://www.greenleafnurseries.co.nz/shop/evergreen/myosotidiumhortensiachathamislandforget-me-not-pb5/"},
 libertia:{name:"Mīkoikoi, native iris",pot:"PB3",id:7886,sku:"libgr3",cents:1695,from:G,match:"libertia grandiflora",url:"https://www.greenleafnurseries.co.nz/shop/native-trees-and-shrubs/flaxes/libertiagrandifloramikoikoi-pb3/"},
 daisy:{name:"Marlborough rock daisy",pot:"PB6.5",id:5946,sku:"pacmin",cents:2995,from:G,match:"pachystegia minor",url:"https://www.greenleafnurseries.co.nz/shop/native-trees-and-shrubs/shrubs-2/pachystegiaminorrockdaisy-pb65/"},
 hebe:{name:"Blue hebe",pot:"1.4 L",id:995162756,sku:"hebsbl1.4",cents:1995,from:G,match:"hebe speciosa blue",url:"https://www.greenleafnurseries.co.nz/shop/native-trees-and-shrubs/our-top-recommendations-for-native-trees-and-shrubs/hebe-speciosa-blue-14ltr/"},
 manuka:{name:"Mānuka, Electric Red",pot:"2.5 L / 3 L",id:995156093,sku:"lepelrd1.5l2",cents:3995,from:G,match:"leptospermum electric red",url:"https://www.greenleafnurseries.co.nz/shop/trees/evergreens/leptospermumelectricredmanuka-15ltr25ltr/"},
 wharariki:{name:"Wharariki, mountain flax",pot:"1 L",id:995152805,sku:"phoco1.0l",cents:1995,from:G,match:"phormium cookianum",url:"https://www.greenleafnurseries.co.nz/shop/native-trees-and-shrubs/flaxes/phormiumcookianum-1ltr/"},
 purple:{name:"Harakeke, purple flax",pot:"pot, 30 to 40 cm",id:995151847,sku:"phoT",cents:895,from:G,match:"phormium t. purpureum",url:"https://www.greenleafnurseries.co.nz/shop/native-trees-and-shrubs/flaxes/995151847/"},
 carex:{name:"Orange sedge",pot:"pot",id:995151387,sku:"cartT",cents:695,from:G,match:"carex testacea",url:"https://www.greenleafnurseries.co.nz/shop/uncategorized/995151387/"},
 tussock:{name:"Red tussock",pot:"pot",id:995154295,sku:"chirubP",cents:1995,from:G,match:"chionochloa rubra",url:"https://www.greenleafnurseries.co.nz/shop/evergreen/chionochloarubraredtussockgrass-pot/"},
 oioi:{name:"Oioi, jointed rush",pot:"pot",id:3315,sku:"aposimP",cents:795,from:G,match:"apodasmia similis",url:"https://www.greenleafnurseries.co.nz/shop/evergreen/leptocarpus-similis-rt-large-70-90/"},
 toetoe:{name:"Toetoe",pot:"1.5 L",id:4603,sku:"corfu5",cents:1995,from:G,match:"cortaderia fulvida",url:"https://www.greenleafnurseries.co.nz/shop/evergreen/cortaderiafulvidatoetoe-15ltr/"},
 pohutukawa:{name:"Pōhutukawa",pot:"PB6.5",id:995152879,sku:"metex6",cents:3995,from:G,match:"metrosideros excelsa",url:"https://www.greenleafnurseries.co.nz/shop/trees/evergreens/995151759/"},
 kowhai:{name:"Kōwhai",pot:"4 L / PB12",id:995153282,sku:"sopmic4.0",cents:6995,from:G,match:"sophora microphylla",url:"https://www.greenleafnurseries.co.nz/shop/native-trees-and-shrubs/our-top-recommendations-for-native-trees-and-shrubs/sophoramicrophylla-4ltr/"},
 mamaku:{name:"Mamaku, black tree fern",pot:"PB5",id:995150627,sku:"cyam5",cents:5995,from:G,match:"cyathea medullaris",url:"https://www.greenleafnurseries.co.nz/shop/native-trees-and-shrubs/ferns-2/cyatheamedullarisblacktreefern-pb5/"},
 nikau:{name:"Nīkau",pot:"",id:3281,sku:"rhosa",cents:4995,from:G,match:"rhopalostylis sapida",url:"https://www.greenleafnurseries.co.nz/shop/native-trees-and-shrubs/our-top-recommendations-for-native-trees-and-shrubs/rhopalostylissapida-2ltr/"},
 tikouka:{name:"Tī kōuka, cabbage tree",pot:"PB8 / 5 L",id:2901,sku:"cora6",cents:6995,from:G,match:"cordyline australis",url:"https://www.greenleafnurseries.co.nz/shop/native-trees-and-shrubs/flaxes/cordylineaustraliscabbagetree-pb860100/"},
 paver:{name:"Sandstone paver, 600 × 600",pot:"",id:7881,sku:"PAV600600N",cents:4200,from:I,match:"sandstone paver 600 x 600 natural",url:"https://www.itmstratford.co.nz/product/sandstone-paver-600-x-600-natural/"},
 bark:{name:"Bark mulch, a cubic metre",pot:"",id:5371,sku:"BARKMED",cents:9500,from:I,match:"bark medium per m3",url:"https://www.itmstratford.co.nz/product/bark-medium-per-m3-ex-yard/"},
}
// a fibreglass shell three metres wide: the shell alone, not the hole, the fence round it that the law asks for, or the work
export const shells={3:2399500,4:2699500,5:2999500,6:3399500,7:3799500},shellFrom='Thermasplash Pools'
// bark goes on 75 mm deep
export const BARK=.075
