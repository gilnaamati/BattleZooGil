with argument0
{   
          
       
     if res_max < RES_MAX_START
    {
        res_max = RES_MAX_START;
    }
     
        
    if res_max >= RES_MAX_MAX
    {
        res_max = RES_MAX_MAX        
    }
    else
    {
        res_max += RES_MAX_RATE;
    } 
        
     
     if res_current <= res_max
    {
        res_current += res_rate;
    }

           
    if res_current >= res_max
    {
        res_current = round(res_max);
    }
    
    
                
}